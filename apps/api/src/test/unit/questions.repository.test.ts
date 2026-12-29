import { describe, expect, it } from 'vitest'
import { db } from '../../db'
import { questions } from '../../db/schema'
import { listTopicSummariesQuery, teacherQuestionScopeCondition } from '../../modules/questions/questions.repository'

function scopeSql(scope: 'all' | 'mine' | 'shared') {
  return db.select().from(questions).where(teacherQuestionScopeCondition(scope, 'teacher-id')).toSQL()
}

describe('escopo de questões do professor', () => {
  it('scope all junta minhas questões e compartilhadas de colegas', () => {
    const { sql, params } = scopeSql('all')
    expect(sql).toContain('"questions"."author_id" = $')
    expect(sql).toContain('"questions"."shared" = $')
    expect(params).toEqual(['teacher-id', 'teacher-id', true])
  })

  it('scope mine restringe ao autor', () => {
    const { sql, params } = scopeSql('mine')
    expect(sql).toContain('"questions"."author_id" = $')
    expect(sql).not.toContain('"questions"."shared"')
    expect(params).toEqual(['teacher-id'])
  })

  it('scope shared são só compartilhadas de outros', () => {
    const { sql, params } = scopeSql('shared')
    expect(sql).toContain('"questions"."author_id" <> $')
    expect(sql).toContain('"questions"."shared" = $')
    expect(params).toEqual(['teacher-id', true])
  })
})

describe('resumo dos assuntos', () => {
  it('conta só questões visíveis e mantém assunto sem questão', () => {
    const { sql, params } = listTopicSummariesQuery('school-id', 'subject-id', 'teacher-id').toSQL()
    expect(sql).toContain('left join "questions"')
    expect(sql).toContain('"questions"."deleted_at" is null')
    expect(sql).toContain('"questions"."author_id" = $')
    expect(sql).toContain('"questions"."shared" = $')
    expect(sql).toContain('group by')
    expect(params).toEqual(['school-id', 'teacher-id', true, 'school-id', 'subject-id'])
  })

  it('não restringe a contagem do gestor', () => {
    const { sql, params } = listTopicSummariesQuery('school-id').toSQL()
    expect(sql).not.toContain('"questions"."author_id"')
    expect(sql).not.toContain('"questions"."shared"')
    expect(params).toEqual(['school-id', 'school-id'])
  })
})
