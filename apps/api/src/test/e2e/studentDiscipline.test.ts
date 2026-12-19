import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildTestApp, makeAdminToken, makeGestorToken, makeProfessorToken, makeSecretariaToken } from '../helpers'

vi.mock('../../modules/studentDiscipline/studentDiscipline.service', () => ({
  listStudentWarningsService: vi.fn(),
  createStudentWarningService: vi.fn(),
  listStudentOccurrencesService: vi.fn(),
  createStudentOccurrenceService: vi.fn(),
}))

import * as service from '../../modules/studentDiscipline/studentDiscipline.service'

const STUDENT_ID = 'c22120e8-c336-4f7d-8d8c-09c24947f001'
const warning = {
  id: 'c22120e8-c336-4f7d-8d8c-09c24947f002',
  studentId: STUDENT_ID,
  schoolId: 'school-id',
  title: 'Advertência',
  description: 'Descrição da advertência',
  severity: 'leve' as const,
  issuedAt: new Date('2026-12-19T10:00:00.000Z'),
  createdAt: new Date('2026-12-19T10:00:00.000Z'),
}
const occurrence = {
  ...warning,
  id: 'c22120e8-c336-4f7d-8d8c-09c24947f003',
}

let app: FastifyInstance
let gestorToken: string
let professorToken: string
let adminToken: string
let secretariaToken: string

beforeAll(async () => {
  app = await buildTestApp()
  gestorToken = makeGestorToken(app)
  professorToken = makeProfessorToken(app)
  adminToken = makeAdminToken(app)
  secretariaToken = makeSecretariaToken(app)
})

afterAll(async () => app.close())

describe('advertências e ocorrências de alunos', () => {
  it('permite ao gestor registrar advertência', async () => {
    vi.mocked(service.createStudentWarningService).mockResolvedValue(warning)
    const response = await app.inject({
      method: 'POST',
      url: `/students/${STUDENT_ID}/warnings`,
      headers: { authorization: `Bearer ${gestorToken}` },
      body: { title: 'Advertência', description: 'Descrição da advertência', severity: 'leve' },
    })
    expect(response.statusCode).toBe(201)
    expect(response.json().data.severity).toBe('leve')
  })

  it('permite ao professor registrar ocorrência', async () => {
    vi.mocked(service.createStudentOccurrenceService).mockResolvedValue(occurrence)
    const response = await app.inject({
      method: 'POST',
      url: `/students/${STUDENT_ID}/occurrences`,
      headers: { authorization: `Bearer ${professorToken}` },
      body: { title: 'Saída antecipada', description: 'Responsável buscou o aluno.' },
    })
    expect(response.statusCode).toBe(201)
    expect(response.json().data.studentId).toBe(STUDENT_ID)
  })

  it.each([
    ['admin', () => adminToken],
    ['secretaria', () => secretariaToken],
  ])('nega aplicação de advertência para %s', async (_role, token) => {
    const response = await app.inject({
      method: 'POST',
      url: `/students/${STUDENT_ID}/warnings`,
      headers: { authorization: `Bearer ${token()}` },
      body: { title: 'Advertência', description: 'Descrição', severity: 'leve' },
    })
    expect(response.statusCode).toBe(403)
  })

  it('rejeita severidade fora dos valores permitidos', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/students/${STUDENT_ID}/warnings`,
      headers: { authorization: `Bearer ${gestorToken}` },
      body: { title: 'Advertência', description: 'Descrição', severity: 'media' },
    })
    expect(response.statusCode).toBe(400)
  })

  it('rejeita id de aluno inválido', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/students/id-invalido/occurrences',
      headers: { authorization: `Bearer ${professorToken}` },
    })
    expect(response.statusCode).toBe(400)
  })
})
