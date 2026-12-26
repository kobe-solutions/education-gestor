import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildTestApp, makeAdminToken, makeGestorToken, makeProfessorToken, makeSecretariaToken } from '../helpers'

vi.mock('../../modules/exams/exams.service')

import * as service from '../../modules/exams/exams.service'

const ID = 'c22120e8-c336-4f7d-8d8c-09c24947f001'
const question = { topicId: ID, alternativeCount: 4, correctIndex: 1, questionId: null }
const body = { title: 'Diagnóstica', subjectId: ID, date: '2026-12-01', classIds: [ID], questions: [question] }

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

  it('cria a prova com as faixas padrão', async () => {
    vi.mocked(service.createExamService).mockResolvedValue({ id: ID } as never)
    expect((await send('professor', 'POST', '/exams', body)).statusCode).toBe(201)
    expect(service.createExamService).toHaveBeenCalledWith(
      'school-id',
      { ...body, serieId: null, criticalMin: 25, intermediateMin: 50, adequateMin: 75 },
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
    ['sem turmas', { classIds: [] }],
    ['turma repetida', { classIds: [ID, ID] }],
    ['sem questões', { questions: [] }],
    ['gabarito fora das alternativas', { questions: [{ ...question, correctIndex: 4 }] }],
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
