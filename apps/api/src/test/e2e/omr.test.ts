import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FastifyInstance } from 'fastify'
import {
  buildTestApp,
  makeAdminToken,
  makeGestorToken,
  makeProfessorToken,
  makeSecretariaToken,
} from '../helpers'
import { OmrEngineError } from '../../lib/omrClient'

vi.mock('../../lib/omrClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/omrClient')>()
  return {
    ...actual,
    omrEnginePreflight: vi.fn(),
    omrEngineRead: vi.fn(),
    omrEngineTemplate: vi.fn(),
  }
})

vi.mock('../../modules/omr/omr.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../modules/omr/omr.service')>()
  return {
    ...actual,
    attachOmrContextService: vi.fn(),
  }
})

import * as omrClient from '../../lib/omrClient'
import * as omrService from '../../modules/omr/omr.service'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function fakePng(width = 100, height = 100): Buffer {
  const buffer = Buffer.alloc(33)
  PNG_SIGNATURE.copy(buffer, 0)
  buffer.writeUInt32BE(13, 8)
  buffer.write('IHDR', 12, 'ascii')
  buffer.writeUInt32BE(width, 16)
  buffer.writeUInt32BE(height, 20)
  return buffer
}

function buildMultipart(
  fields: Record<string, string>,
  file?: { buffer: Buffer; filename?: string; contentType?: string },
) {
  const boundary = '----irisomrtestboundary'
  const chunks: Buffer[] = []
  for (const [key, value] of Object.entries(fields)) {
    chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`))
  }
  if (file) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${file.filename ?? 'folha.png'}"\r\nContent-Type: ${file.contentType ?? 'image/png'}\r\n\r\n`,
      ),
    )
    chunks.push(file.buffer)
    chunks.push(Buffer.from('\r\n'))
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`))
  return {
    payload: Buffer.concat(chunks),
    headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  }
}

function authHeaders(token: string, extra: Record<string, string> = {}) {
  return { authorization: `Bearer ${token}`, ...extra }
}

describe('rotas OMR', () => {
  let app: FastifyInstance
  let gestorToken: string
  let professorToken: string
  let secretariaToken: string
  let adminToken: string

  beforeAll(async () => {
    app = await buildTestApp()
    gestorToken = makeGestorToken(app)
    professorToken = makeProfessorToken(app)
    secretariaToken = makeSecretariaToken(app)
    adminToken = makeAdminToken(app)
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    vi.mocked(omrClient.omrEnginePreflight).mockReset()
    vi.mocked(omrClient.omrEngineRead).mockReset()
    vi.mocked(omrClient.omrEngineTemplate).mockReset()
    vi.mocked(omrService.attachOmrContextService).mockReset()
  })

  it('gera o modelo da folha com validação e apenas para papéis permitidos', async () => {
    vi.mocked(omrClient.omrEngineTemplate).mockResolvedValue({
      buffer: Buffer.from('%PDF-1.4'),
      mimetype: 'application/pdf',
      filename: 'template-q10-c5-A4.pdf',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/omr/template?questions=10&choices=5&title=Avalia%C3%A7%C3%A3o&format=pdf&printSize=A4&copiesPerA4=1',
      headers: authHeaders(gestorToken),
    })
    expect(response.statusCode, response.body).toBe(200)
    expect(response.headers['content-type']).toContain('application/pdf')
    expect(response.headers['content-disposition']).toContain('template-q10-c5-A4.pdf')
    expect(response.body).toBe('%PDF-1.4')
    expect(omrClient.omrEngineTemplate).toHaveBeenCalledWith({
      questions: 10,
      choices: 5,
      title: 'Avaliação',
      format: 'pdf',
      printSize: 'A4',
      copiesPerA4: 1,
    })

    const defaults = await app.inject({
      method: 'GET',
      url: '/omr/template?questions=3&choices=4',
      headers: authHeaders(professorToken),
    })
    expect(defaults.statusCode, defaults.body).toBe(200)
    expect(omrClient.omrEngineTemplate).toHaveBeenLastCalledWith({
      questions: 3,
      choices: 4,
      title: undefined,
      format: 'pdf',
      printSize: 'A4',
      copiesPerA4: 1,
    })

    const unauthorizedRole = await app.inject({
      method: 'GET',
      url: '/omr/template?questions=3&choices=4',
      headers: authHeaders(adminToken),
    })
    expect(unauthorizedRole.statusCode).toBe(403)

    const secretariaWithoutSchool = await app.inject({
      method: 'GET',
      url: '/omr/template?questions=3&choices=4',
      headers: authHeaders(secretariaToken),
    })
    expect(secretariaWithoutSchool.statusCode).toBe(400)

    const invalidLayout = await app.inject({
      method: 'GET',
      url: '/omr/template?questions=101&choices=5',
      headers: authHeaders(gestorToken),
    })
    expect(invalidLayout.statusCode).toBe(400)

    const invalidCopies = await app.inject({
      method: 'GET',
      url: '/omr/template?questions=3&choices=5&format=png&copiesPerA4=2',
      headers: authHeaders(gestorToken),
    })
    expect(invalidCopies.statusCode).toBe(400)
    expect(omrClient.omrEngineTemplate).toHaveBeenCalledTimes(2)
  })

  it('exige sessão, papel permitido e escola ativa para secretaria', async () => {
    const anonymous = await app.inject({ method: 'POST', url: '/omr/read' })
    expect(anonymous.statusCode).toBe(401)

    const admin = await app.inject({
      method: 'POST',
      url: '/omr/read',
      headers: authHeaders(adminToken),
    })
    expect(admin.statusCode).toBe(403)

    const secretariaWithoutSchool = await app.inject({
      method: 'POST',
      url: '/omr/read',
      headers: authHeaders(secretariaToken),
    })
    expect(secretariaWithoutSchool.statusCode).toBe(400)

    vi.mocked(omrClient.omrEnginePreflight).mockResolvedValue({
      markers: [0, 1, 2, 3],
      expected_markers: [0, 1, 2, 3],
      all_markers_visible: true,
      laplacian_variance: 120.5,
    })
    const body = buildMultipart({ questions: '10', choices: '5' }, { buffer: fakePng() })
    const secretaria = await app.inject({
      method: 'POST',
      url: '/omr/preflight',
      headers: authHeaders(secretariaToken, { 'x-school-id': 'school-id', ...body.headers }),
      payload: body.payload,
    })
    expect(secretaria.statusCode).toBe(200)
  })

  it('faz preflight e devolve o envelope padrão', async () => {
    vi.mocked(omrClient.omrEnginePreflight).mockResolvedValue({
      markers: [0, 1, 2, 3],
      expected_markers: [0, 1, 2, 3],
      all_markers_visible: true,
      laplacian_variance: 88.25,
    })
    const body = buildMultipart({ questions: '10', choices: '5' }, { buffer: fakePng() })
    const response = await app.inject({
      method: 'POST',
      url: '/omr/preflight',
      headers: authHeaders(professorToken, body.headers),
      payload: body.payload,
    })
    expect(response.statusCode, response.body).toBe(200)
    const parsed = response.json()
    expect(parsed.message).toBe('Prévia analisada com sucesso.')
    expect(parsed.status).toBe(200)
    expect(parsed.data.all_markers_visible).toBe(true)
    expect(parsed.data.laplacian_variance).toBe(88.25)
    expect(omrClient.omrEnginePreflight).toHaveBeenCalledWith({
      file: expect.objectContaining({ mimetype: 'image/png', filename: 'folha.png' }),
      questions: 10,
      choices: 5,
    })
  })

  it('lê a folha normalizando o gabarito opcional', async () => {
    vi.mocked(omrClient.omrEngineRead).mockResolvedValue({
      status: 'needs_review',
      review_reasons: ['thresholds_not_calibrated'],
      layout_id: 'omr-a4-v3-q3-c5',
      markers: [0, 1, 2, 3],
      quality: {},
      qr: { state: 'read', payload: { layout_id: 'omr-a4-v3-q3-c5' } },
      attendance: { value: 42, digits: [] },
      answers: [
        { question: 1, state: 'marcada', choice: 'B', candidates: ['B'], scores: { A: 0.1, B: 0.9 }, score: 0.9, margin: 0.8 },
        { question: 2, state: 'marcada', choice: 'D', candidates: ['D'], scores: { A: 0.1, D: 0.9 }, score: 0.9, margin: 0.8 },
        { question: 3, state: 'branco', choice: null, candidates: [], scores: { A: 0.1 }, score: 0.1, margin: 0 },
      ],
      score: { value: 2, max: 3, provisional: true },
      correct_count: 2,
    })
    const body = buildMultipart(
      { questions: '3', choices: '5', title: 'Avaliação', answer_key: 'b, D, ' },
      { buffer: fakePng() },
    )
    const response = await app.inject({
      method: 'POST',
      url: '/omr/read',
      headers: authHeaders(gestorToken, body.headers),
      payload: body.payload,
    })
    expect(response.statusCode, response.body).toBe(200)
    const parsed = response.json()
    expect(parsed.data.status).toBe('needs_review')
    expect(parsed.data.attendance.value).toBe(42)
    expect(omrClient.omrEngineRead).toHaveBeenCalledWith({
      file: expect.objectContaining({ mimetype: 'image/png' }),
      questions: 3,
      choices: 5,
      title: 'Avaliação',
      answerKey: ['B', 'D', null],
      includeOverlay: false,
    })
  })

  it('aceita gabarito em JSON e rejeita entradas incoerentes', async () => {
    vi.mocked(omrClient.omrEngineRead).mockResolvedValue({
      status: 'needs_review',
      review_reasons: [],
      layout_id: 'omr-a4-v3-q3-c5',
      markers: [0, 1, 2, 3],
      quality: {},
      qr: { state: 'unreadable', payload: null },
      attendance: { value: null, digits: [] },
      answers: [],
    })
    const jsonBody = buildMultipart(
      { questions: '3', choices: '5', answer_key: '["B", "D", null]' },
      { buffer: fakePng() },
    )
    const jsonResponse = await app.inject({
      method: 'POST',
      url: '/omr/read',
      headers: authHeaders(professorToken, jsonBody.headers),
      payload: jsonBody.payload,
    })
    expect(jsonResponse.statusCode, jsonResponse.body).toBe(200)
    expect(vi.mocked(omrClient.omrEngineRead).mock.calls.at(-1)?.[0].answerKey).toEqual(['B', 'D', null])

    const invalidCases: Array<Record<string, string>> = [
      { questions: '0', choices: '5' },
      { questions: '3', choices: '6' },
      { questions: '3', choices: '5', answer_key: 'A,B' },
      { questions: '3', choices: '5', answer_key: 'A,B,F' },
      { questions: '3', choices: '5', answer_key: 'not-json' },
    ]
    for (const fields of invalidCases) {
      const body = buildMultipart(fields, { buffer: fakePng() })
      const response = await app.inject({
        method: 'POST',
        url: '/omr/read',
        headers: authHeaders(professorToken, body.headers),
        payload: body.payload,
      })
      expect(response.statusCode, JSON.stringify(fields)).toBe(400)
    }
  })

  it('valida arquivo, tipo real, dimensões e limites de tamanho', async () => {
    const invalidImage = buildMultipart(
      { questions: '3', choices: '5' },
      { buffer: Buffer.from('not an image'), filename: 'folha.txt', contentType: 'text/plain' },
    )
    const invalidResponse = await app.inject({
      method: 'POST',
      url: '/omr/read',
      headers: authHeaders(professorToken, invalidImage.headers),
      payload: invalidImage.payload,
    })
    expect(invalidResponse.statusCode).toBe(422)

    const hugeImage = buildMultipart(
      { questions: '3', choices: '5' },
      { buffer: fakePng(10_000, 5_000) },
    )
    const hugeResponse = await app.inject({
      method: 'POST',
      url: '/omr/read',
      headers: authHeaders(professorToken, hugeImage.headers),
      payload: hugeImage.payload,
    })
    expect(hugeResponse.statusCode).toBe(413)

    const tooLargeBuffer = Buffer.alloc(20 * 1024 * 1024 + 1)
    PNG_SIGNATURE.copy(tooLargeBuffer, 0)
    const tooLarge = buildMultipart({ questions: '3', choices: '5' }, { buffer: tooLargeBuffer })
    const tooLargeResponse = await app.inject({
      method: 'POST',
      url: '/omr/read',
      headers: authHeaders(professorToken, tooLarge.headers),
      payload: tooLarge.payload,
    })
    expect(tooLargeResponse.statusCode).toBe(413)

    const missingFile = buildMultipart({ questions: '3', choices: '5' })
    const missingResponse = await app.inject({
      method: 'POST',
      url: '/omr/read',
      headers: authHeaders(professorToken, missingFile.headers),
      payload: missingFile.payload,
    })
    expect(missingResponse.statusCode).toBe(400)

    const nonMultipart = await app.inject({
      method: 'POST',
      url: '/omr/read',
      headers: authHeaders(professorToken),
      payload: { questions: 3, choices: 5 },
    })
    expect(nonMultipart.statusCode).toBe(400)
  })

  it('associa aluno e nota quando a turma e a avaliação são informadas', async () => {
    const classId = '00000000-0000-0000-0000-000000000010'
    const assessmentId = '00000000-0000-0000-0000-000000000011'
    const engineResult = {
      status: 'needs_review',
      review_reasons: ['thresholds_not_calibrated'],
      layout_id: 'omr-a4-v3-q3-c5',
      markers: [0, 1, 2, 3],
      quality: {},
      qr: { state: 'unreadable', payload: null },
      attendance: { value: 2, digits: [] },
      answers: [],
      score: { value: 2, max: 3, provisional: true },
      correct_count: 2,
    }
    vi.mocked(omrClient.omrEngineRead).mockResolvedValue(engineResult)
    vi.mocked(omrService.attachOmrContextService).mockResolvedValue({
      ...engineResult,
      student_match: {
        status: 'matched',
        student_number: 2,
        student: { id: 'student-id', name: 'Ana Lima', student_number: 2, enrollment_code: '20260001' },
      },
      grade: {
        status: 'saved',
        value: 6.67,
        assessment_id: assessmentId,
        student_id: 'student-id',
      },
    })
    const body = buildMultipart(
      { questions: '3', choices: '5', class_id: classId, assessment_id: assessmentId },
      { buffer: fakePng() },
    )
    const response = await app.inject({
      method: 'POST',
      url: '/omr/read',
      headers: authHeaders(gestorToken, body.headers),
      payload: body.payload,
    })
    expect(response.statusCode, response.body).toBe(200)
    const parsed = response.json()
    expect(parsed.data.student_match.student.name).toBe('Ana Lima')
    expect(parsed.data.grade).toMatchObject({ status: 'saved', value: 6.67 })
    expect(parsed.message).toContain('nota registrada automaticamente')
    expect(omrService.attachOmrContextService).toHaveBeenCalledWith({
      schoolId: 'school-id',
      classId,
      assessmentId,
      result: engineResult,
    })
    expect(omrClient.omrEngineRead).toHaveBeenCalledWith({
      file: expect.objectContaining({ mimetype: 'image/png' }),
      questions: 3,
      choices: 5,
      includeOverlay: false,
    })
  })

  it('rejeita avaliação sem turma e mapeia contexto inexistente', async () => {
    const withoutClass = buildMultipart(
      { questions: '3', choices: '5', assessment_id: '00000000-0000-0000-0000-000000000011' },
      { buffer: fakePng() },
    )
    const invalid = await app.inject({
      method: 'POST',
      url: '/omr/read',
      headers: authHeaders(professorToken, withoutClass.headers),
      payload: withoutClass.payload,
    })
    expect(invalid.statusCode).toBe(400)

    vi.mocked(omrClient.omrEngineRead).mockResolvedValue({
      status: 'needs_review',
      review_reasons: [],
      layout_id: 'omr-a4-v3-q3-c5',
      markers: [0, 1, 2, 3],
      quality: {},
      qr: { state: 'unreadable', payload: null },
      attendance: { value: null, digits: [] },
      answers: [],
    })
    vi.mocked(omrService.attachOmrContextService).mockRejectedValue(
      new omrService.OmrContextError('A turma selecionada não foi encontrada.', 404),
    )
    const body = buildMultipart(
      { questions: '3', choices: '5', class_id: '00000000-0000-0000-0000-000000000010' },
      { buffer: fakePng() },
    )
    const missing = await app.inject({
      method: 'POST',
      url: '/omr/read',
      headers: authHeaders(professorToken, body.headers),
      payload: body.payload,
    })
    expect(missing.statusCode).toBe(404)
    expect(missing.json().error).toBe('A turma selecionada não foi encontrada.')
  })

  it('mapeia erros do motor para mensagens seguras', async () => {
    const body = buildMultipart({ questions: '3', choices: '5' }, { buffer: fakePng() })
    const send = () =>
      app.inject({
        method: 'POST',
        url: '/omr/read',
        headers: authHeaders(professorToken, body.headers),
        payload: body.payload,
      })

    vi.mocked(omrClient.omrEngineRead).mockRejectedValueOnce(
      new OmrEngineError('Tempo esgotado ao ler a folha. Tente novamente.', 504),
    )
    const timeout = await send()
    expect(timeout.statusCode).toBe(504)

    vi.mocked(omrClient.omrEngineRead).mockRejectedValueOnce(
      new OmrEngineError('Não foi possível retificar a folha: marcadores ausentes.', 422),
    )
    const invalidSheet = await send()
    expect(invalidSheet.statusCode).toBe(422)
    expect(invalidSheet.json().error).toBe('Não foi possível retificar a folha: marcadores ausentes.')

    vi.mocked(omrClient.omrEngineRead).mockRejectedValueOnce(
      new OmrEngineError('Chave de API ausente ou inválida.', 401),
    )
    const unauthorized = await send()
    expect(unauthorized.statusCode).toBe(503)
    expect(unauthorized.json().error).toBe(
      'Serviço de leitura de gabaritos indisponível. Tente novamente em instantes.',
    )

    vi.mocked(omrClient.omrEngineRead).mockRejectedValueOnce(
      new OmrEngineError('Erro interno', 500),
    )
    const failure = await send()
    expect(failure.statusCode).toBe(502)
  })
})
