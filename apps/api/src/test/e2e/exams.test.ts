import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildTestApp, makeAdminToken, makeGestorToken, makeProfessorToken, makeSecretariaToken } from '../helpers'

vi.mock('../../modules/exams/exams.service')
vi.mock('../../modules/exams/examResults.service')

import * as service from '../../modules/exams/exams.service'
import * as resultsService from '../../modules/exams/examResults.service'

const ID = 'c22120e8-c336-4f7d-8d8c-09c24947f001'
const question = { topicId: ID, alternativeCount: 4, correctIndex: 1, questionId: null }
const body = { kind: 'mock_exam', title: 'Diagnóstica', subjectId: ID, date: '2026-12-01', classIds: [ID], questions: [question] }

let app: FastifyInstance
let tokens: Record<'gestor' | 'professor' | 'admin' | 'secretaria', string>

beforeAll(async () => {
  app = await buildTestApp()
  tokens = {
    gestor: makeGestorToken(app),
    professor: makeProfessorToken(app),
    admin: makeAdminToken(app),
    secretaria: makeSecretariaToken(app),
  }
})
beforeEach(() => vi.resetAllMocks())
afterAll(async () => app.close())

function send(role: keyof typeof tokens, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) {
  return app.inject({ method, url, headers: { authorization: `Bearer ${tokens[role]}` }, payload })
}

describe('provas', () => {
  it('passa o professor do token e deixa o gestor ver a escola toda', async () => {
    vi.mocked(service.listExamsService).mockResolvedValue({ data: [], total: 0 })
    expect((await send('professor', 'GET', '/exams')).statusCode).toBe(200)
    expect((await send('gestor', 'GET', '/exams')).statusCode).toBe(200)
    expect(vi.mocked(service.listExamsService).mock.calls.map((call) => call[2])).toEqual(['professor-id', undefined])
  })

  it('filtra por tipo e por resultados, sem aceitar outro valor em hasResults', async () => {
    vi.mocked(service.listExamsService).mockResolvedValue({ data: [], total: 0 })
    expect((await send('professor', 'GET', '/exams?kind=activity&hasResults=true')).statusCode).toBe(200)
    expect(vi.mocked(service.listExamsService).mock.calls[0][1]).toMatchObject({ kind: 'activity', hasResults: 'true' })
    expect((await send('professor', 'GET', '/exams?hasResults=false')).statusCode).toBe(400)
    expect((await send('professor', 'GET', '/exams?kind=outro')).statusCode).toBe(400)
  })

  it('salva a avaliação mesmo quando a questão não traz dificuldade', async () => {
    vi.mocked(service.createExamService).mockResolvedValue({ id: ID } as never)
    expect((await send('professor', 'POST', '/exams', body)).statusCode).toBe(201)
    expect(vi.mocked(service.createExamService).mock.calls[0][1].questions[0].difficulty).toBeNull()
  })

  it('cria a prova com as faixas padrão', async () => {
    vi.mocked(service.createExamService).mockResolvedValue({ id: ID } as never)
    expect((await send('professor', 'POST', '/exams', body)).statusCode).toBe(201)
    expect(service.createExamService).toHaveBeenCalledWith(
      'school-id',
      {
        ...body, serieId: null, criticalMin: 25, intermediateMin: 50, adequateMin: 75,
        questions: [{ ...question, statement: null, alternatives: null, explanation: null, difficulty: null }],
      },
      'professor-id',
    )
  })

  it.each(['admin', 'secretaria'] as const)('nega acesso para %s', async (role) => {
    expect((await send(role, 'GET', '/exams')).statusCode).toBe(403)
    expect((await send(role, 'POST', '/exams', body)).statusCode).toBe(403)
    expect((await send(role, 'GET', `/exams/${ID}`)).statusCode).toBe(403)
    expect((await send(role, 'DELETE', `/exams/${ID}`)).statusCode).toBe(403)
  })

  it.each([
    ['sem tipo', { kind: undefined }],
    ['sem turmas', { classIds: [] }],
    ['turma repetida', { classIds: [ID, ID] }],
    ['sem questões', { questions: [] }],
    ['gabarito fora das alternativas', { questions: [{ ...question, correctIndex: 4 }] }],
    ['enunciado sem alternativas', { questions: [{ ...question, statement: 'Quanto é?' }] }],
    ['alternativas sem enunciado', { questions: [{ ...question, alternatives: ['1', '2', '3', '4'] }] }],
    ['número de alternativas diferente', { questions: [{ ...question, statement: 'Quanto é?', alternatives: ['1', '2'] }] }],
    ['resolução sem enunciado', { questions: [{ ...question, explanation: 'Some.' }] }],
    ['faixas fora de ordem', { criticalMin: 60 }],
    ['data inválida', { date: '01/12/2026' }],
  ])('rejeita prova %s', async (_case, change) => {
    expect((await send('professor', 'POST', '/exams', { ...body, ...change })).statusCode).toBe(400)
  })

  it.each([
    ['Exam not found', 404],
    ['Exam belongs to another author', 403],
    ['Exam has answers', 409],
    ['Class has answers', 409],
  ])('traduz "%s" para %i', async (message, status) => {
    vi.mocked(service.updateExamService).mockRejectedValue(new Error(message))
    expect((await send('professor', 'PUT', `/exams/${ID}`, body)).statusCode).toBe(status)
  })
})

describe('levar questões ao banco', () => {
  const url = `/exams/${ID}/questions/bank`

  it('usa o professor do token e não compartilha por padrão', async () => {
    vi.mocked(service.addExamQuestionsToBankService).mockResolvedValue({ exam: { id: ID } as never, questionIds: [] })
    const response = await send('professor', 'POST', url, { examQuestionIds: [ID] })
    expect(response.statusCode).toBe(201)
    expect(response.json().data).toEqual({ id: ID })
    expect(service.addExamQuestionsToBankService).toHaveBeenCalledWith('school-id', ID, { examQuestionIds: [ID], shared: false }, 'professor-id')
  })

  it.each([
    ['Only the author can add to bank', 403],
    ['Question already in bank', 409],
    ['Question has no text', 400],
    ['Question not found', 404],
  ])('traduz "%s" para %i', async (message, status) => {
    vi.mocked(service.addExamQuestionsToBankService).mockRejectedValue(new Error(message))
    expect((await send('professor', 'POST', url, { examQuestionIds: [ID] })).statusCode).toBe(status)
  })

  it('recusa lista vazia ou repetida e nega a secretaria', async () => {
    expect((await send('professor', 'POST', url, { examQuestionIds: [] })).statusCode).toBe(400)
    expect((await send('professor', 'POST', url, { examQuestionIds: [ID, ID] })).statusCode).toBe(400)
    expect((await send('secretaria', 'POST', url, { examQuestionIds: [ID] })).statusCode).toBe(403)
  })
})

describe('respostas e resultados', () => {
  const answersUrl = `/exams/${ID}/classes/${ID}/answers`
  const answered = { examQuestionId: ID, status: 'answered', selectedIndex: 2 }
  const makeStudents = (answers: object[]) => ({ students: [{ studentId: ID, status: 'present', answers }] })

  it('grava as respostas em nome do professor do token', async () => {
    vi.mocked(resultsService.saveClassAnswersService).mockResolvedValue({ students: [] })
    expect((await send('professor', 'PUT', answersUrl, makeStudents([answered]))).statusCode).toBe(200)
    expect(resultsService.saveClassAnswersService).toHaveBeenCalledWith('school-id', ID, ID, makeStudents([answered]), 'professor-id')
  })

  it.each([
    ['marcada sem letra', [{ ...answered, selectedIndex: null }]],
    ['em branco com letra', [{ ...answered, status: 'blank' }]],
    ['repetida', [answered, answered]],
  ])('rejeita resposta %s', async (_case, answers) => {
    expect((await send('professor', 'PUT', answersUrl, makeStudents(answers))).statusCode).toBe(400)
  })

  it('separa a ficha do aluno das rotas da prova', async () => {
    vi.mocked(resultsService.getStudentExamsService).mockResolvedValue({} as never)
    expect((await send('gestor', 'GET', `/exams/students/${ID}?examId=${ID}`)).statusCode).toBe(200)
    expect(resultsService.getStudentExamsService).toHaveBeenCalledWith('school-id', ID, ID, undefined)
  })

  it('responde 404 para turma que o professor não acompanha', async () => {
    vi.mocked(resultsService.getExamResultsService).mockRejectedValue(new Error('Class not found'))
    expect((await send('professor', 'GET', `/exams/${ID}/results?classId=${ID}`)).statusCode).toBe(404)
  })

  it.each(['admin', 'secretaria'] as const)('nega acesso para %s', async (role) => {
    for (const url of [answersUrl, `/exams/${ID}/results`, `/exams/students/${ID}`]) {
      expect((await send(role, 'GET', url)).statusCode).toBe(403)
    }
  })
})
