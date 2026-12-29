import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from '../../env'
import { FacialEngineError } from '../../lib/facialClient'
import { captureEnrollmentService } from '../../modules/facial/facial.service'

vi.mock('../../lib/facialClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/facialClient')>()
  return {
    ...actual,
    facialEngineGrantConsent: vi.fn(),
    facialEngineEnrollFaces: vi.fn(),
    facialEngineEnsurePerson: vi.fn(),
    facialEngineHealth: vi.fn(),
    facialEngineListPeople: vi.fn(),
  }
})

vi.mock('../../modules/facial/facial.repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../modules/facial/facial.repository')>()
  return {
    ...actual,
    findFacialSettingsRepository: vi.fn(),
    findStudentForFacialRepository: vi.fn(),
    findEnrollmentRepository: vi.fn(),
    findActiveConsentRepository: vi.fn(),
    findResponsibleGuardianForFacialRepository: vi.fn(),
    upsertActiveConsentRepository: vi.fn(),
    upsertEnrollmentRepository: vi.fn(),
  }
})

import * as facialClient from '../../lib/facialClient'
import * as facialRepository from '../../modules/facial/facial.repository'

const originalUrl = env.FACIAL_ENGINE_URL
const originalApiKey = env.FACIAL_ENGINE_API_KEY

const STUDENT_ID = '00000000-0000-0000-0000-000000000011'
const BASE_ENROLLMENT = {
  id: 'enrollment-1',
  schoolId: 'school-id',
  studentId: STUDENT_ID,
  status: 'capture_requested',
  ageGroup: 'child',
  templateCount: 0,
  engine: 'opencv-sface-yunet',
  modelVersion: 'SFace-YuNet-2026may',
  providerPersonId: null,
  lastEnrolledAt: null,
  lastSyncedAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
}

const file = {
  buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
  mimetype: 'image/jpeg',
  filename: 'frame-1.jpg',
}

beforeAll(() => {
  env.FACIAL_ENGINE_URL = 'http://facial-engine.test'
  env.FACIAL_ENGINE_API_KEY = 'test-key'
})

afterAll(() => {
  env.FACIAL_ENGINE_URL = originalUrl
  env.FACIAL_ENGINE_API_KEY = originalApiKey
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(facialRepository.findFacialSettingsRepository).mockResolvedValue({
    schoolId: 'school-id',
    timezone: 'America/Sao_Paulo',
    facialRecognitionEnabled: true,
    facialAttendanceMode: 'auto_present',
  })
  vi.mocked(facialRepository.findStudentForFacialRepository).mockResolvedValue({
    id: STUDENT_ID,
    schoolId: 'school-id',
    name: 'Ana Teste',
    birthDate: '2015-01-01',
    enrollmentStatus: 'active',
    enrollmentCode: '2026-001',
    motherName: 'Maria',
    fatherName: null,
    deletedAt: null,
  })
  vi.mocked(facialRepository.findEnrollmentRepository).mockResolvedValue(BASE_ENROLLMENT)
  vi.mocked(facialRepository.findActiveConsentRepository).mockResolvedValue({
    id: 'consent-1',
    schoolId: 'school-id',
    studentId: STUDENT_ID,
    status: 'granted',
    guardianName: 'Maria',
    guardianRelation: 'mae',
    verificationMethod: 'portal_autenticado',
    documentRef: 'CADASTRO-2026-001',
    termsVersion: 'v1.0',
    grantedAt: new Date(),
    revokedAt: null,
    createdByUserId: 'user-id',
    createdAt: new Date(),
    updatedAt: new Date(),
  })
  vi.mocked(facialRepository.upsertActiveConsentRepository).mockResolvedValue({
    id: 'consent-1',
    schoolId: 'school-id',
    studentId: STUDENT_ID,
    status: 'granted',
    guardianName: 'Maria',
    guardianRelation: 'mae',
    verificationMethod: 'portal_autenticado',
    documentRef: 'CADASTRO-2026-001',
    termsVersion: 'v1.0',
    grantedAt: new Date(),
    revokedAt: null,
    createdByUserId: 'user-id',
    createdAt: new Date(),
    updatedAt: new Date(),
  })
  vi.mocked(facialRepository.upsertEnrollmentRepository).mockImplementation(async (input) => ({
    ...BASE_ENROLLMENT,
    ...input,
  }))
  vi.mocked(facialClient.facialEngineGrantConsent).mockResolvedValue()
  vi.mocked(facialClient.facialEngineEnrollFaces).mockResolvedValue({
    person_id: 42,
    templates_created: 1,
    quality: 0.9,
    engine: 'opencv-sface-yunet',
  })
})

describe('captureEnrollmentService', () => {
  it('reutiliza o providerPersonId salvo sem recriar a pessoa no motor', async () => {
    vi.mocked(facialRepository.findEnrollmentRepository).mockResolvedValue({
      ...BASE_ENROLLMENT,
      providerPersonId: '42',
    })

    await captureEnrollmentService({
      schoolId: 'school-id',
      studentId: STUDENT_ID,
      userId: 'user-id',
      files: [file],
    })

    expect(facialClient.facialEngineEnsurePerson).not.toHaveBeenCalled()
    expect(facialClient.facialEngineGrantConsent).toHaveBeenCalledWith(
      'school-id',
      42,
      expect.objectContaining({ guardianName: 'Maria' }),
    )
    expect(facialClient.facialEngineEnrollFaces).toHaveBeenCalledWith(
      'school-id',
      42,
      [file],
      expect.objectContaining({ begin: undefined, finalize: undefined }),
    )
    expect(facialRepository.upsertEnrollmentRepository).toHaveBeenCalledWith(
      expect.objectContaining({ providerPersonId: '42' }),
    )
  })

  it('recria a pessoa no motor quando o providerPersonId salvo não existe mais', async () => {
    vi.mocked(facialRepository.findEnrollmentRepository).mockResolvedValue({
      ...BASE_ENROLLMENT,
      providerPersonId: '42',
    })
    vi.mocked(facialClient.facialEngineEnrollFaces)
      .mockRejectedValueOnce(new FacialEngineError('Pessoa não encontrada', 404))
      .mockResolvedValueOnce({
        person_id: 77,
        templates_created: 1,
        quality: 0.9,
        engine: 'opencv-sface-yunet',
      })
    vi.mocked(facialClient.facialEngineEnsurePerson).mockResolvedValue({
      id: 77,
      external_id: STUDENT_ID,
      name: 'Ana Teste',
      age_group: 'child',
      active: true,
      consent_valid: true,
      face_templates: 0,
    })

    await captureEnrollmentService({
      schoolId: 'school-id',
      studentId: STUDENT_ID,
      userId: 'user-id',
      files: [file],
    })

    expect(facialClient.facialEngineEnrollFaces).toHaveBeenNthCalledWith(
      1,
      'school-id',
      42,
      [file],
      expect.any(Object),
    )
    expect(facialClient.facialEngineEnsurePerson).toHaveBeenCalledTimes(1)
    expect(facialClient.facialEngineEnrollFaces).toHaveBeenNthCalledWith(
      2,
      'school-id',
      77,
      [file],
      expect.any(Object),
    )
    expect(facialRepository.upsertEnrollmentRepository).toHaveBeenCalledWith(
      expect.objectContaining({ providerPersonId: '77' }),
    )
  })
})
