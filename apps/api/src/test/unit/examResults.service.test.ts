import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../modules/exams/exams.repository')
vi.mock('../../modules/exams/exams.service')

import * as repository from '../../modules/exams/exams.repository'
import { getExamService } from '../../modules/exams/exams.service'
import {
  getClassAnswersService,
  getExamResultsService,
  getStudentExamsService,
  saveClassAnswersService,
} from '../../modules/exams/examResults.service'

const schoolId = 'school-id'
const teacherId = 'teacher-id'

const base = {
  id: 'exam-id', kind: 'mock_exam' as const, title: 'Diagnóstica', subjectId: 'math', subjectName: 'Matemática',
  date: '2026-12-01', authorId: teacherId, authorName: 'Ana', criticalMin: 25, intermediateMin: 50, adequateMin: 75,
}
const questions = [1, 2].map((number) => ({
  id: `q${number}`, number, topicId: 't1', topicCode: null, topicName: 'Frações', alternativeCount: 4,
  correctIndex: 0, questionId: null, statement: null, statementImages: [], alternatives: null, alternativeImages: [], explanation: null, difficulty: null,
}))
const exam = {
  ...base, questions, hasAnswers: true, canEdit: true,
  classes: [
    { id: 'class-a', name: '5º A', canAccess: true, hasAnswers: true },
    { id: 'class-b', name: '5º B', canAccess: false, hasAnswers: true },
  ],
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getExamService).mockResolvedValue(exam)
  vi.mocked(repository.withLockedExamRepository).mockImplementation(async (_school, _id, run) => run({} as never))
  vi.mocked(repository.findExamRepository).mockResolvedValue(base)
  vi.mocked(repository.listExamClassesRepository).mockResolvedValue([
    { examId: 'exam-id', id: 'class-a', name: '5º A', participationCount: 1 },
  ])
  vi.mocked(repository.listTeacherAssignmentsRepository).mockResolvedValue([{ classId: 'class-a', subjectId: 'math' }])
  vi.mocked(repository.listExamQuestionsRepository).mockResolvedValue(questions.map((question) => ({ ...question, examId: 'exam-id' })))
  vi.mocked(repository.listEnrolledStudentsRepository).mockResolvedValue([
    { studentId: 'ana', studentName: 'Ana', classId: 'class-a' },
    { studentId: 'moved-in', studentName: 'Beto', classId: 'class-a' },
    { studentId: 'new', studentName: 'Caio', classId: 'class-a' },
  ])
  vi.mocked(repository.listExamParticipationsRepository).mockResolvedValue([
    { id: 'p-ana', studentId: 'ana', studentName: 'Ana', classId: 'class-a', status: 'present' },
    { id: 'p-moved-out', studentId: 'moved-out', studentName: 'Davi', classId: 'class-a', status: 'absent' },
    { id: 'p-moved-in', studentId: 'moved-in', studentName: 'Beto', classId: 'class-b', status: 'present' },
  ])
  vi.mocked(repository.listAnswersRepository).mockResolvedValue([
    { participationId: 'p-ana', examQuestionId: 'q1', status: 'answered', selectedIndex: 0 },
    { participationId: 'p-ana', examQuestionId: 'q2', status: 'blank', selectedIndex: null },
  ])
  vi.mocked(repository.listClassExamsRepository).mockResolvedValue([base])
  vi.mocked(repository.listExamScoresRepository).mockResolvedValue([])
  vi.mocked(repository.countExamQuestionsRepository).mockResolvedValue([])
})

describe('respostas da turma', () => {
  it('mantém o aluno na turma em que fez a prova', async () => {
    const { students } = await getClassAnswersService(schoolId, 'exam-id', 'class-a', teacherId)
    expect(students.map(({ studentId, status }) => [studentId, status])).toEqual([
      ['ana', 'present'], ['new', 'pending'], ['moved-out', 'absent'],
    ])
  })

  it('não abre nem grava turma sem acesso', async () => {
    const input = { students: [{ studentId: 'ana', status: 'absent' as const, answers: [] }] }
    await expect(getClassAnswersService(schoolId, 'exam-id', 'class-b', teacherId)).rejects.toThrow('Class not found')
    await expect(saveClassAnswersService(schoolId, 'exam-id', 'class-b', input, teacherId)).rejects.toThrow('Class not found')
    await expect(getExamResultsService(schoolId, 'exam-id', 'class-b', teacherId)).rejects.toThrow('Class not found')
  })

  it('revalida dentro do lock que a turma ainda pertence à avaliação', async () => {
    vi.mocked(repository.listExamClassesRepository).mockResolvedValueOnce([])
    const input = { students: [{ studentId: 'ana', status: 'absent' as const, answers: [] }] }

    await expect(saveClassAnswersService(schoolId, 'exam-id', 'class-a', input, teacherId))
      .rejects.toThrow('Class not found')
    expect(repository.replaceParticipationsRepository).not.toHaveBeenCalled()
  })

  it('revalida dentro do lock a disciplina que o professor leciona', async () => {
    vi.mocked(repository.listTeacherAssignmentsRepository).mockResolvedValueOnce([])
    const input = { students: [{ studentId: 'ana', status: 'absent' as const, answers: [] }] }

    await expect(saveClassAnswersService(schoolId, 'exam-id', 'class-a', input, teacherId))
      .rejects.toThrow('Class not found')
    expect(repository.replaceParticipationsRepository).not.toHaveBeenCalled()
  })

  it('completa com branco as questões não informadas', async () => {
    await saveClassAnswersService(schoolId, 'exam-id', 'class-a', {
      students: [{ studentId: 'new', status: 'present', answers: [{ examQuestionId: 'q2', status: 'answered', selectedIndex: 3 }] }],
    })
    expect(vi.mocked(repository.replaceParticipationsRepository).mock.calls[0][4]).toEqual([{
      studentId: 'new', status: 'present', answers: [
        { examQuestionId: 'q1', status: 'blank', selectedIndex: null },
        { examQuestionId: 'q2', status: 'answered', selectedIndex: 3 },
      ],
    }])
  })

  it('trata presente com tudo em branco como sem respostas lançadas', async () => {
    await saveClassAnswersService(schoolId, 'exam-id', 'class-a', {
      students: [{ studentId: 'new', status: 'present', answers: [{ examQuestionId: 'q1', status: 'blank', selectedIndex: null }] }],
    })
    expect(vi.mocked(repository.replaceParticipationsRepository).mock.calls[0][4][0].status).toBe('pending')
  })

  it.each([
    ['aluno de fora da turma', { studentId: 'moved-in', status: 'present' as const, answers: [] }, 'Student not found'],
    ['questão de outra prova', { studentId: 'ana', status: 'present' as const, answers: [{ examQuestionId: 'other', status: 'blank' as const, selectedIndex: null }] }, 'Invalid answer'],
    ['letra inexistente', { studentId: 'ana', status: 'present' as const, answers: [{ examQuestionId: 'q1', status: 'answered' as const, selectedIndex: 4 }] }, 'Invalid answer'],
  ])('recusa %s', async (_case, student, message) => {
    await expect(saveClassAnswersService(schoolId, 'exam-id', 'class-a', { students: [student] })).rejects.toThrow(message)
    expect(repository.replaceParticipationsRepository).not.toHaveBeenCalled()
  })
})

describe('resultados', () => {
  it('usa a primeira turma com acesso e separa ausentes e pendentes', async () => {
    const { classId, summary } = await getExamResultsService(schoolId, 'exam-id', undefined, teacherId)
    expect(classId).toBe('class-a')
    expect(vi.mocked(repository.listEnrolledStudentsRepository).mock.calls[0][1]).toEqual(['class-a'])
    expect(summary).toMatchObject({ present: 1, absent: 1, pending: 1, averageGrade: 5, blankAnswers: 1 })
  })

  it('compara com a prova anterior da turma e ignora as posteriores', async () => {
    const makePast = (id: string, date: string) => ({ ...base, id, date })
    vi.mocked(repository.listClassExamsRepository).mockResolvedValue([
      makePast('first', '2026-03-01'), makePast('not-launched', '2026-06-01'), base, makePast('same-day-later', base.date),
    ])
    vi.mocked(repository.countExamQuestionsRepository).mockResolvedValue([{ examId: 'first', total: 4 }, { examId: 'exam-id', total: 2 }])
    vi.mocked(repository.listExamScoresRepository).mockResolvedValue([
      { examId: 'first', classId: 'class-a', studentId: 'ana', status: 'present', correct: 1 },
      { examId: 'first', classId: 'class-b', studentId: 'moved-out', status: 'present', correct: 4 },
      { examId: 'exam-id', classId: 'class-a', studentId: 'ana', status: 'present', correct: 1 },
    ])
    const { history, students } = await getExamResultsService(schoolId, 'exam-id', 'class-a', teacherId)
    expect(history.map(({ id, percent }) => [id, percent])).toEqual([['first', 25], ['exam-id', 50]])
    expect(students.map(({ studentId, previous }) => [studentId, previous])).toEqual([
      ['ana', { correct: 1, total: 4 }], ['new', null], ['moved-out', null],
    ])
  })

  it('mostra ao professor só as provas das turmas e disciplinas dele', async () => {
    vi.mocked(repository.findStudentRepository).mockResolvedValue({ id: 'ana', name: 'Ana' })
    vi.mocked(repository.listStudentExamsRepository).mockResolvedValue([
      { ...base, participationId: 'p-ana', classId: 'class-a', className: '5º A', status: 'present' },
      { ...base, id: 'history-exam', subjectId: 'history', participationId: 'p-2', classId: 'class-a', className: '5º A', status: 'present' },
    ])
    vi.mocked(repository.listTeacherAssignmentsRepository).mockResolvedValue([{ classId: 'class-a', subjectId: 'math' }])

    const history = await getStudentExamsService(schoolId, 'ana', undefined, teacherId)
    expect(history.exams.map((item) => [item.id, item.score?.grade])).toEqual([['exam-id', 5]])
    expect(history.context).toMatchObject({ examId: 'exam-id', classId: 'class-a', subjectId: 'math' })
    expect([history.previousStudentId, history.nextStudentId]).toEqual([null, 'new'])
    expect(history.comparison.topics).toMatchObject([{ topicId: 't1', group: 'wrong' }])
  })

  it('separa a ficha por tipo e não compara assuntos em atividades', async () => {
    const participation = { participationId: 'p-ana', classId: 'class-a', className: '5º A', status: 'present' as const }
    vi.mocked(repository.findStudentRepository).mockResolvedValue({ id: 'ana', name: 'Ana' })
    vi.mocked(repository.listStudentExamsRepository).mockResolvedValue([
      { ...base, id: 'old-activity', kind: 'activity', ...participation },
      { ...base, ...participation },
      { ...base, id: 'activity', kind: 'activity', ...participation },
    ])
    const kinds = [{ kind: 'activity', examId: 'activity' }, { kind: 'mock_exam', examId: 'exam-id' }]

    const mockExams = await getStudentExamsService(schoolId, 'ana', 'exam-id')
    expect(mockExams.exams.map((item) => item.id)).toEqual(['exam-id'])
    expect(mockExams.kinds).toEqual(kinds)
    expect(mockExams.comparison.topics).toHaveLength(1)

    vi.mocked(getExamService).mockResolvedValue({ ...exam, id: 'activity', kind: 'activity' })
    const activities = await getStudentExamsService(schoolId, 'ana')
    expect(activities.context).toMatchObject({ examId: 'activity', kind: 'activity' })
    expect(activities.exams.map((item) => item.id)).toEqual(['old-activity', 'activity'])
    expect(activities.kinds).toEqual(kinds)
    expect(activities.comparison).toEqual({ examIds: [], singleQuestionPerTopic: false, topics: [] })
  })

  it('responde como inexistente para aluno que o professor não acompanha', async () => {
    vi.mocked(repository.findStudentRepository).mockResolvedValue({ id: 'ana', name: 'Ana' })
    vi.mocked(repository.listStudentExamsRepository).mockResolvedValue([])
    vi.mocked(repository.listTeacherAssignmentsRepository).mockResolvedValue([{ classId: 'class-z', subjectId: 'math' }])
    vi.mocked(repository.listStudentClassIdsRepository).mockResolvedValue(['class-a'])
    await expect(getStudentExamsService(schoolId, 'ana', undefined, teacherId)).rejects.toThrow('Student not found')
  })
})
