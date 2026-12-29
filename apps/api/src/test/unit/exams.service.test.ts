import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../modules/exams/exams.repository')
vi.mock('../../modules/questions/questions.repository')

import * as repository from '../../modules/exams/exams.repository'
import * as questionsRepository from '../../modules/questions/questions.repository'
import {
  createExamService,
  deleteExamService,
  getExamService,
  listExamsService,
  updateExamService,
} from '../../modules/exams/exams.service'

const schoolId = 'school-id'
const teacherId = 'teacher-id'

const exam = {
  id: 'exam-id', kind: 'mock_exam' as const, title: 'Diagnóstica', subjectId: 'math', subjectName: 'Matemática',
  date: '2026-12-01', authorId: teacherId, authorName: 'Ana', criticalMin: 25, intermediateMin: 50, adequateMin: 75,
}
const question = {
  examId: 'exam-id', id: 'eq-1', number: 1, topicId: 'topic-1', topicCode: 'D01', topicName: 'Frações', alternativeCount: 2,
  correctIndex: 0, questionId: 'bank-1', statement: 'Texto antigo', statementImages: [], alternatives: ['1', '2'], alternativeImages: [null, null], explanation: null, difficulty: null,
}
const noText = { statement: null, statementImages: [], alternatives: null, alternativeImages: [], explanation: null }
const ownText = { statement: 'Quanto é 1 + 1?', statementImages: [], alternatives: ['1', '2'], alternativeImages: [null, null], explanation: 'Some.' }
const input = {
  kind: 'mock_exam' as const, title: 'Diagnóstica', subjectId: 'math', date: '2026-12-01',
  criticalMin: 25, intermediateMin: 50, adequateMin: 75, classIds: ['class-a'],
  questions: [{ id: 'eq-1', topicId: 'topic-1', alternativeCount: 2, correctIndex: 1, questionId: 'bank-1', difficulty: null, ...noText }],
}

function makeClass(id: string, participationCount = 0) {
  return { examId: 'exam-id', id, name: id, participationCount }
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(questionsRepository.subjectExistsRepository).mockResolvedValue(true)
  vi.mocked(repository.findSchoolClassIdsRepository).mockImplementation(async (_school, ids) => ids)
  vi.mocked(repository.findSubjectTopicIdsRepository).mockImplementation(async (_school, _subject, ids) => ids)
  vi.mocked(repository.listTeacherAssignmentsRepository).mockResolvedValue([{ classId: 'class-a', subjectId: 'math' }])
  vi.mocked(repository.findExamRepository).mockResolvedValue(exam)
  vi.mocked(repository.listExamClassesRepository).mockResolvedValue([makeClass('class-a')])
  vi.mocked(repository.listExamQuestionsRepository).mockResolvedValue([question])
  vi.mocked(repository.findBankQuestionsRepository).mockResolvedValue([])
  vi.mocked(repository.createExamRepository).mockResolvedValue({ id: 'exam-id' })
  vi.mocked(repository.withLockedExamRepository).mockImplementation(async (_school, _id, run) => run({} as never))
})

describe('acesso às provas', () => {
  it('esconde do professor a prova sem turma em que ele leciona a disciplina', async () => {
    vi.mocked(repository.listTeacherAssignmentsRepository).mockResolvedValue([{ classId: 'class-a', subjectId: 'history' }])
    await expect(getExamService(schoolId, 'exam-id', teacherId)).rejects.toThrow('Exam not found')
    await expect(getExamService(schoolId, 'exam-id')).resolves.toMatchObject({ id: 'exam-id', canEdit: true })
  })

  it('mostra na lista só as turmas que o professor acompanha, com os totais de cada uma', async () => {
    vi.mocked(repository.listExamsRepository).mockResolvedValue({ data: [exam], total: 1 })
    vi.mocked(repository.countExamQuestionsRepository).mockResolvedValue([{ examId: 'exam-id', total: 4 }])
    vi.mocked(repository.listExamClassesRepository).mockResolvedValue([makeClass('class-a', 3), makeClass('class-b')])
    vi.mocked(repository.listExamScoresRepository).mockResolvedValue([
      { examId: 'exam-id', classId: 'class-a', studentId: 's1', status: 'present', correct: 4 },
      { examId: 'exam-id', classId: 'class-a', studentId: 's2', status: 'present', correct: 1 },
      { examId: 'exam-id', classId: 'class-a', studentId: 'moved', status: 'absent', correct: 0 },
    ])
    // 'moved' fez a prova na turma A e hoje está na B: só conta na A.
    vi.mocked(repository.listEnrolledStudentsRepository).mockResolvedValue([
      { studentId: 's1', studentName: 'Um', classId: 'class-a' },
      { studentId: 's2', studentName: 'Dois', classId: 'class-a' },
      { studentId: 's3', studentName: 'Três', classId: 'class-a' },
      { studentId: 'moved', studentName: 'Quatro', classId: 'class-b' },
    ])

    const asTeacher = await listExamsService(schoolId, { page: 1, limit: 20 }, teacherId)
    const asManager = await listExamsService(schoolId, { page: 1, limit: 20 })
    const classA = {
      id: 'class-a', name: 'class-a', total: 4, present: 2, absent: 1, percent: 62.5,
      levels: { very_critical: 0, critical: 1, intermediate: 0, adequate: 1 },
    }
    expect(asTeacher.data[0].classes).toEqual([classA])
    expect(asManager.data[0].classes).toMatchObject([classA, { id: 'class-b', total: 0, present: 0, percent: null }])
  })

  it('impede o professor de alterar ou excluir prova de outro autor', async () => {
    vi.mocked(repository.findExamRepository).mockResolvedValue({ ...exam, authorId: 'other' })
    await expect(updateExamService(schoolId, 'exam-id', input, teacherId)).rejects.toThrow('Exam belongs to another author')
    await expect(deleteExamService(schoolId, 'exam-id', teacherId)).rejects.toThrow('Exam belongs to another author')
    expect(repository.deleteExamRepository).not.toHaveBeenCalled()
  })

  it('recusa turma em que o professor não leciona, mas aceita do gestor', async () => {
    const newExam = { ...input, classIds: ['class-b'], questions: [{ ...input.questions[0], id: undefined, questionId: null }] }
    await expect(createExamService(schoolId, newExam, teacherId)).rejects.toThrow('Class not taught by teacher')
    await createExamService(schoolId, newExam)
    expect(vi.mocked(repository.createExamRepository).mock.calls[0][1]).toBeNull()
  })
})

describe('referências da prova', () => {
  it('recusa turma ou assunto de outra escola', async () => {
    vi.mocked(repository.findSchoolClassIdsRepository).mockResolvedValue([])
    await expect(createExamService(schoolId, input)).rejects.toThrow('Class not found')
    vi.mocked(repository.findSchoolClassIdsRepository).mockResolvedValue(['class-a'])
    vi.mocked(repository.findSubjectTopicIdsRepository).mockResolvedValue([])
    await expect(createExamService(schoolId, input)).rejects.toThrow('Topic not found')
  })

  it('copia a questão do banco e recusa a que o professor não pode ver', async () => {
    const newExam = { ...input, questions: [{ ...input.questions[0], id: undefined }] }
    await expect(createExamService(schoolId, newExam, teacherId)).rejects.toThrow('Question not found')

    vi.mocked(repository.findBankQuestionsRepository).mockResolvedValue([
      { id: 'bank-1', statement: 'Quanto é?', statementImages: [], alternatives: ['1', '2'], correctIndex: 0, alternativeImages: [null, null], explanation: 'Some.' },
    ])
    await createExamService(schoolId, newExam, teacherId)
    expect(vi.mocked(repository.createExamRepository).mock.calls[0][4]).toEqual([{
      number: 1, topicId: 'topic-1', alternativeCount: 2, correctIndex: 0, questionId: 'bank-1',
      statement: 'Quanto é?', statementImages: [], alternatives: ['1', '2'], alternativeImages: [null, null], explanation: 'Some.', difficulty: null,
    }])
  })

  it('salva a avaliação com questões sem dificuldade', async () => {
    const newExam = { ...input, questions: [{ ...input.questions[0], id: undefined, questionId: null }] }
    await createExamService(schoolId, newExam, teacherId)
    expect(vi.mocked(repository.createExamRepository).mock.calls[0][4][0]).toMatchObject({ difficulty: null })
  })
})

describe('questões de avaliação', () => {
  it('mantém o texto das questões legadas ao editar a avaliação', async () => {
    const legacy = { ...question, questionId: null, ...ownText }
    vi.mocked(repository.listExamQuestionsRepository).mockResolvedValue([legacy])
    const edit = {
      ...input,
      questions: [{ ...input.questions[0], questionId: null, ...ownText, statement: 'Texto alterado' }],
    }
    await updateExamService(schoolId, 'exam-id', edit, teacherId)
    expect(vi.mocked(repository.replaceExamQuestionsRepository).mock.calls[0][3][0]).toMatchObject({
      id: 'eq-1', statement: ownText.statement, alternatives: ownText.alternatives,
    })
  })

  it('com respostas, corrige a dificuldade sem mudar as notas', async () => {
    vi.mocked(repository.listExamClassesRepository).mockResolvedValue([makeClass('class-a', 2)])
    await updateExamService(schoolId, 'exam-id', {
      ...input,
      questions: [{ ...input.questions[0], difficulty: 'hard' }],
    }, teacherId)
    expect(repository.correctExamQuestionRepository).toHaveBeenCalledWith({}, schoolId, 'eq-1', { topicId: 'topic-1', correctIndex: 1, difficulty: 'hard' })
    expect(repository.replaceExamQuestionsRepository).not.toHaveBeenCalled()
  })
})

describe('edição da prova', () => {
  it('mantém a cópia da questão mesmo que a original tenha mudado', async () => {
    vi.mocked(repository.findBankQuestionsRepository).mockResolvedValue([
      {
        id: 'bank-1',
        statement: 'Texto novo no banco',
        statementImages: [],
        alternatives: ['1', '2'],
        correctIndex: 0,
        alternativeImages: [null, null],
        explanation: null,
      },
    ])
    await updateExamService(schoolId, 'exam-id', input, teacherId)
    expect(repository.findBankQuestionsRepository).toHaveBeenCalledWith(schoolId, [], teacherId)
    expect(vi.mocked(repository.replaceExamQuestionsRepository).mock.calls[0][3][0]).toMatchObject({
      id: 'eq-1', statement: 'Texto antigo', correctIndex: 0, difficulty: null,
    })
  })

  it('com respostas, corrige o gabarito sem recriar as questões', async () => {
    vi.mocked(repository.listExamClassesRepository).mockResolvedValue([makeClass('class-a', 2)])
    await updateExamService(schoolId, 'exam-id', input, teacherId)
    expect(repository.correctExamQuestionRepository).toHaveBeenCalledWith({}, schoolId, 'eq-1', { topicId: 'topic-1', correctIndex: 1, difficulty: null })
    expect(repository.replaceExamQuestionsRepository).not.toHaveBeenCalled()
  })

  it.each([
    ['incluir questão', { questions: [...input.questions, { topicId: 'topic-1', alternativeCount: 4, correctIndex: 0, questionId: null, difficulty: null, ...noText }] }, 'Exam has answers'],
    ['trocar questão', { questions: [{ topicId: 'topic-1', alternativeCount: 2, correctIndex: 0, questionId: null, difficulty: null, ...noText }] }, 'Exam has answers'],
    ['mudar o número de alternativas', { questions: [{ ...input.questions[0], alternativeCount: 4 }] }, 'Exam has answers'],
    ['retirar turma com respostas', { classIds: ['class-b'] }, 'Class has answers'],
  ])('com respostas, bloqueia %s', async (_case, change, message) => {
    vi.mocked(repository.listExamClassesRepository).mockResolvedValue([makeClass('class-a', 2)])
    await expect(updateExamService(schoolId, 'exam-id', { ...input, ...change })).rejects.toThrow(message)
    expect(repository.updateExamRepository).not.toHaveBeenCalled()
  })
})
