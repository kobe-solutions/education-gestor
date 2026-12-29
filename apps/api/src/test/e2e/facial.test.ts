import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { buildTestApp, makeGestorToken, makeProfessorToken } from '../helpers'
import type { FastifyInstance } from 'fastify'
import { FacialEngineError } from '../../lib/facialClient'

vi.mock('../../modules/facial/facial.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../modules/facial/facial.service')>()
  return {
    ...actual,
    getFacialSettingsService: vi.fn(),
    updateFacialSettingsService: vi.fn(),
    getFacialStatusService: vi.fn(),
    listFacialStudentsOverviewService: vi.fn(),
    grantBiometricConsentService: vi.fn(),
    revokeBiometricConsentService: vi.fn(),
    requestEnrollmentCaptureService: vi.fn(),
    captureEnrollmentService: vi.fn(),
    cancelEnrollmentCaptureService: vi.fn(),
    listDevicesService: vi.fn(),
    createDeviceService: vi.fn(),
    rotateDeviceTokenService: vi.fn(),
    revokeDeviceService: vi.fn(),
    listCheckinsService: vi.fn(),
    authenticateDeviceService: vi.fn(),
    recognizeByDeviceService: vi.fn(),
  }
})

import * as facialService from '../../modules/facial/facial.service'

const STUDENT_ID = '00000000-0000-0000-0000-000000000011'
const DEVICE_ID = '00000000-0000-0000-0000-000000000022'

let app: FastifyInstance
let gestorToken: string
let professorToken: string

beforeAll(async () => {
  app = await buildTestApp()
  gestorToken = makeGestorToken(app)
  professorToken = makeProfessorToken(app)
})

afterAll(async () => {
  await app.close()
})

describe('facial settings', () => {
  it('retorna 200 para gestor', async () => {
    vi.mocked(facialService.getFacialSettingsService).mockResolvedValue({
      schoolId: 'school-id',
      timezone: 'America/Sao_Paulo',
      facialRecognitionEnabled: false,
      facialAttendanceMode: 'auto_present',
      engineConfigured: false,
    })

    const response = await app.inject({
      method: 'GET',
      url: '/schools/facial-settings',
      headers: { authorization: `Bearer ${gestorToken}` },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json().data.facialRecognitionEnabled).toBe(false)
  })

  it('bloqueia professor na escrita e permite leitura de configuração', async () => {
    const professor = await app.inject({
      method: 'PUT',
      url: '/schools/facial-settings',
      headers: { authorization: `Bearer ${professorToken}` },
      payload: { facialRecognitionEnabled: true },
    })
    expect(professor.statusCode).toBe(403)

    const professorRead = await app.inject({
      method: 'GET',
      url: '/schools/facial-settings',
      headers: { authorization: `Bearer ${professorToken}` },
    })
    expect(professorRead.statusCode).toBe(200)

    const anonymous = await app.inject({ method: 'GET', url: '/schools/facial-settings' })
    expect(anonymous.statusCode).toBe(401)
  })

  it('atualiza configuração e registra auditoria', async () => {
    vi.mocked(facialService.updateFacialSettingsService).mockResolvedValue({
      schoolId: 'school-id',
      timezone: 'America/Sao_Paulo',
      facialRecognitionEnabled: true,
      facialAttendanceMode: 'auto_present',
    })

    const response = await app.inject({
      method: 'PUT',
      url: '/schools/facial-settings',
      headers: { authorization: `Bearer ${gestorToken}` },
      payload: { facialRecognitionEnabled: true, timezone: 'America/Sao_Paulo' },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json().data.facialAttendanceMode).toBe('auto_present')
    expect(facialService.updateFacialSettingsService).toHaveBeenCalledWith(
      'school-id',
      expect.objectContaining({ facialRecognitionEnabled: true, timezone: 'America/Sao_Paulo' }),
    )
    const lastPayload = vi.mocked(facialService.updateFacialSettingsService).mock.calls.at(-1)?.[1]
    expect(lastPayload).not.toHaveProperty('facialAttendanceMode')
  })
})

describe('cadastro facial de alunos', () => {
  it('lista alunos com status facial paginado para o gestor', async () => {
    vi.mocked(facialService.listFacialStudentsOverviewService).mockResolvedValue({
      data: [
        {
          studentId: STUDENT_ID,
          name: 'Aluno Teste',
          enrollmentCode: '2026-001',
          enrollmentStatus: 'active',
          facialEnrollmentStatus: 'not_enrolled',
          templateCount: 0,
          lastEnrolledAt: null,
        },
      ],
      total: 1,
      page: 1,
      limit: 10,
    })

    const response = await app.inject({
      method: 'GET',
      url: '/facial/students',
      headers: { authorization: `Bearer ${gestorToken}` },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json().data).toMatchObject({ total: 1, page: 1, limit: 10 })
    expect(response.json().data.data).toHaveLength(1)
    expect(response.json().data.data[0].facialEnrollmentStatus).toBe('not_enrolled')
    expect(response.json().data.data[0]).not.toHaveProperty('ageGroup')
    expect(response.json().data.data[0]).not.toHaveProperty('consentActive')
    expect(facialService.listFacialStudentsOverviewService).toHaveBeenCalledWith('school-id', {
      page: 1,
      limit: 10,
    })
  })

  it('repassa página, limite e busca para a listagem facial', async () => {
    vi.mocked(facialService.listFacialStudentsOverviewService).mockResolvedValue({
      data: [],
      total: 0,
      page: 2,
      limit: 5,
    })

    const response = await app.inject({
      method: 'GET',
      url: '/facial/students?page=2&limit=5&search=Ana',
      headers: { authorization: `Bearer ${gestorToken}` },
    })
    expect(response.statusCode).toBe(200)
    expect(facialService.listFacialStudentsOverviewService).toHaveBeenCalledWith('school-id', {
      page: 2,
      limit: 5,
      search: 'Ana',
    })
  })

  it('bloqueia professor na listagem de cadastro facial', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/facial/students',
      headers: { authorization: `Bearer ${professorToken}` },
    })
    expect(response.statusCode).toBe(403)
  })

  it('não expõe mensagem crua do motor facial', async () => {
    vi.mocked(facialService.getFacialStatusService).mockRejectedValue(
      new FacialEngineError('Secret engine diagnostic', 403),
    )

    const response = await app.inject({
      method: 'GET',
      url: `/students/${STUDENT_ID}/facial-status`,
      headers: { authorization: `Bearer ${gestorToken}` },
    })
    expect(response.statusCode).toBe(503)
    expect(response.json().error).not.toContain('Secret engine')
    expect(response.json().error).toMatch(/Motor de reconhecimento facial/)
  })

  it('repassa o motivo de validação recusado pelo motor facial', async () => {
    vi.mocked(facialService.captureEnrollmentService).mockRejectedValue(
      new FacialEngineError('ANTI_SPOOF: A verificação anti-fraude rejeitou a captura', 422),
    )
    const boundary = '----irisfacialtestboundary'
    const payload = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="files"; filename="frame-1.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`,
      ),
      Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ])

    const response = await app.inject({
      method: 'POST',
      url: `/students/${STUDENT_ID}/facial-enrollment/capture?begin=true`,
      headers: {
        authorization: `Bearer ${gestorToken}`,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    })
    expect(response.statusCode).toBe(422)
    expect(response.json().error).toContain('anti-fraude')
  })
})

describe('biometric consent', () => {
  it('registra consentimento com dados válidos', async () => {
    vi.mocked(facialService.grantBiometricConsentService).mockResolvedValue({
      id: 'consent-id',
      schoolId: 'school-id',
      studentId: STUDENT_ID,
      status: 'granted',
      guardianName: 'Maria Responsável',
      guardianRelation: 'mae',
      verificationMethod: 'assinatura_presencial',
      documentRef: 'TERMO-001',
      termsVersion: 'v1.0',
      grantedAt: new Date(),
      revokedAt: null,
      createdByUserId: 'gestor-id',
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    const response = await app.inject({
      method: 'POST',
      url: `/students/${STUDENT_ID}/biometric-consent`,
      headers: { authorization: `Bearer ${gestorToken}` },
      payload: {
        guardianName: 'Maria Responsável',
        guardianRelation: 'mae',
        verificationMethod: 'assinatura_presencial',
        documentRef: 'TERMO-001',
      },
    })
    expect(response.statusCode).toBe(201)
    expect(facialService.grantBiometricConsentService).toHaveBeenCalledWith(
      expect.objectContaining({ studentId: STUDENT_ID, documentRef: 'TERMO-001' }),
    )
  })

  it('rejeita consentimento inválido com 400', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/students/${STUDENT_ID}/biometric-consent`,
      headers: { authorization: `Bearer ${gestorToken}` },
      payload: { guardianName: 'A', guardianRelation: 'outro' },
    })
    expect(response.statusCode).toBe(400)
  })

  it('propaga erro de regra de negócio da revogação', async () => {
    vi.mocked(facialService.revokeBiometricConsentService).mockRejectedValue(
      new facialService.FacialError('Não há consentimento ativo para este aluno', 404),
    )

    const response = await app.inject({
      method: 'POST',
      url: `/students/${STUDENT_ID}/biometric-consent/revoke`,
      headers: { authorization: `Bearer ${gestorToken}` },
    })
    expect(response.statusCode).toBe(404)
  })
})

describe('facial devices', () => {
  it('cria dispositivo e devolve token uma única vez', async () => {
    vi.mocked(facialService.createDeviceService).mockResolvedValue({
      device: {
        id: DEVICE_ID,
        schoolId: 'school-id',
        name: 'Portaria',
        location: 'Entrada principal',
        status: 'active',
        lastSeenAt: null,
        appVersion: null,
        modelVersion: null,
        pendingEvents: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      token: 'fdev_secret',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/facial/devices',
      headers: { authorization: `Bearer ${gestorToken}` },
      payload: { name: 'Portaria', location: 'Entrada principal' },
    })
    expect(response.statusCode).toBe(201)
    expect(response.json().data.token).toBe('fdev_secret')
    expect(response.json().data.device).not.toHaveProperty('token')
    expect(response.json().data.device).not.toHaveProperty('tokenHash')
  })
})

describe('reconhecimento pelo quiosque', () => {
  it('retorna 401 sem token de dispositivo', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/facial/recognize',
      headers: { 'content-type': 'multipart/form-data; boundary=test' },
      payload: '--test--',
    })
    expect(response.statusCode).toBe(401)
  })

  it('retorna 401 para dispositivo desconhecido', async () => {
    vi.mocked(facialService.authenticateDeviceService).mockResolvedValue(null)
    const response = await app.inject({
      method: 'POST',
      url: '/facial/recognize',
      headers: { 'x-device-token': 'fdev_invalid' },
    })
    expect(response.statusCode).toBe(401)
  })
})

describe('consulta de check-ins', () => {
  it('permite leitura por professor da própria escola', async () => {
    vi.mocked(facialService.listCheckinsService).mockResolvedValue([])
    const response = await app.inject({
      method: 'GET',
      url: '/facial/checkins?date=2026-03-10',
      headers: { authorization: `Bearer ${professorToken}` },
    })
    expect(response.statusCode).toBe(200)
    expect(facialService.listCheckinsService).toHaveBeenCalledWith('school-id', {
      date: '2026-03-10',
    })
  })
})
