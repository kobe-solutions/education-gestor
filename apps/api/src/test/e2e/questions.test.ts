import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildTestApp, makeAdminToken, makeGestorToken, makeProfessorToken, makeSecretariaToken } from '../helpers'

vi.mock('../../modules/questions/questions.service')

import * as service from '../../modules/questions/questions.service'

const ID = 'c22120e8-c336-4f7d-8d8c-09c24947f001'
const body = { topicId: ID, statement: 'Quanto é 2 + 2?', alternatives: ['3', '4'], correctIndex: 1, difficulty: 'easy' as const }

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

function send(role: keyof typeof tokens, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, payload?: object) {
  return app.inject({ method, url, headers: { authorization: `Bearer ${tokens[role]}` }, payload })
}

describe('banco de questões', () => {
  it('limita a lista do professor ao que ele pode ver e mostra tudo ao gestor', async () => {
    vi.mocked(service.listQuestionsService).mockResolvedValue({ data: [], total: 0 })

    expect((await send('professor', 'GET', '/questions')).statusCode).toBe(200)
    expect((await send('gestor', 'GET', '/questions')).statusCode).toBe(200)

    expect(vi.mocked(service.listQuestionsService).mock.calls.map((call) => call[2])).toEqual(['professor-id', undefined])
  })

  it('cria a questão com o professor do token como autor', async () => {
    vi.mocked(service.createQuestionService).mockResolvedValue({ id: ID } as never)
    const response = await send('professor', 'POST', '/questions', body)
    expect(response.statusCode).toBe(201)
    expect(service.createQuestionService).toHaveBeenCalledWith('school-id', 'professor-id', {
      ...body,
      statementImages: [],
      alternativeImages: [null, null],
      shared: false,
    })
  })

  it.each(['gestor', 'admin', 'secretaria'] as const)('nega criação, edição e exclusão para %s', async (role) => {
    expect((await send(role, 'POST', '/questions', body)).statusCode).toBe(403)
    expect((await send(role, 'PUT', `/questions/${ID}`, body)).statusCode).toBe(403)
    expect((await send(role, 'PATCH', `/questions/${ID}/sharing`, { shared: true })).statusCode).toBe(403)
    expect((await send(role, 'DELETE', `/questions/${ID}`)).statusCode).toBe(403)
  })

  it.each(['admin', 'secretaria'] as const)('nega consulta para %s', async (role) => {
    expect((await send(role, 'GET', '/questions')).statusCode).toBe(403)
  })

  it.each([
    ['alternativa correta inexistente', { correctIndex: 2 }],
    ['uma única alternativa', { alternatives: ['4'], correctIndex: 0 }],
    ['alternativa vazia', { alternatives: ['3', ' '] }],
    ['enunciado vazio', { statement: '' }],
    ['dificuldade ausente', { difficulty: undefined }],
  ])('rejeita %s', async (_case, change) => {
    expect((await send('professor', 'POST', '/questions', { ...body, ...change })).statusCode).toBe(400)
  })

  it('repassa o filtro de dificuldade não informada', async () => {
    vi.mocked(service.listQuestionsService).mockResolvedValue({ data: [], total: 0 })
    expect((await send('professor', 'GET', '/questions?difficulty=unset')).statusCode).toBe(200)
    expect(service.listQuestionsService).toHaveBeenCalledWith('school-id', expect.objectContaining({ difficulty: 'unset' }), 'professor-id')
  })

  it('responde 404 quando a questão não é do professor', async () => {
    vi.mocked(service.updateQuestionService).mockRejectedValue(new Error('Question not found'))
    expect((await send('professor', 'PUT', `/questions/${ID}`, body)).statusCode).toBe(404)
  })

  it('limita o resumo dos assuntos ao que o professor pode ver', async () => {
    vi.mocked(service.listTopicSummariesService).mockResolvedValue([])
    expect((await send('professor', 'GET', '/topics/summary?subjectId=' + ID)).statusCode).toBe(200)
    expect((await send('gestor', 'GET', '/topics/summary')).statusCode).toBe(200)
    expect(vi.mocked(service.listTopicSummariesService).mock.calls).toEqual([
      ['school-id', ID, 'professor-id'],
      ['school-id', undefined, undefined],
    ])
  })

  it.each(['admin', 'secretaria'] as const)('nega o resumo dos assuntos para %s', async (role) => {
    expect((await send(role, 'GET', '/topics/summary')).statusCode).toBe(403)
  })

  it('responde 409 para assunto repetido', async () => {
    vi.mocked(service.createTopicService).mockRejectedValue(new Error('Topic already exists'))
    expect((await send('professor', 'POST', '/topics', { subjectId: ID, name: 'Inferência' })).statusCode).toBe(409)
  })
})
