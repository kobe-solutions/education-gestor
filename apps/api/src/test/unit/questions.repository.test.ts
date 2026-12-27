import { describe, expect, it } from 'vitest'
import { listTopicSummariesQuery } from '../../modules/questions/questions.repository'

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
