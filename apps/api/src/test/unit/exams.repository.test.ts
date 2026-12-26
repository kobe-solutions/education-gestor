import { describe, expect, it } from 'vitest'
import { db } from '../../db'
import { exams } from '../../db/schema'
import { hasMatchingResult, listClassExamsQuery } from '../../modules/exams/exams.repository'

function render(classId?: string, viewerTeacherId?: string) {
  return db.select({ id: exams.id }).from(exams).where(hasMatchingResult(classId, viewerTeacherId)).toSQL()
}

describe('histórico da turma', () => {
  it('traz só avaliações do mesmo tipo', () => {
    const exam = { kind: 'mock_exam' as const, subjectId: 'math', serieId: null, date: '2026-12-01' }
    const { sql, params } = listClassExamsQuery('school-id', exam, 'class-a').toSQL()
    expect(sql).toContain('"exams"."kind" = $3')
    expect(params).toEqual(['school-id', 'class-a', 'mock_exam', 'math', '2026-12-01'])
  })
})

describe('filtro de avaliações com resultados', () => {
  it('exige do professor um lançamento em turma e disciplina em que ele leciona', () => {
    const { sql, params } = render(undefined, 'teacher-id')
    expect(sql).toContain('"timetable_slots"."class_id" = "exam_participations"."class_id"')
    expect(sql).toContain('"timetable_slots"."subject_id" = "exams"."subject_id"')
    expect(sql).toContain('"timetable_slots"."teacher_id" = $1')
    expect(params).toEqual(['teacher-id'])
  })

  it('combina o filtro de turma e não restringe o gestor', () => {
    expect(render('class-a', 'teacher-id').params).toEqual(['class-a', 'teacher-id'])
    expect(render('class-a').params).toEqual(['class-a'])
    expect(render().params).toEqual([])
  })
})
