import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { env } from '../../env'
import {
  FacialEngineError,
  facialEngineCancelEnrollment,
  facialEngineEnrollFaces,
  facialEngineEnsurePerson,
  facialEngineGrantConsent,
  facialEngineHealth,
  facialEngineListPeople,
  facialEngineRecognize,
  facialEngineRevokeConsent,
  type EngineFile,
} from '../../lib/facialClient'
import {
  createCheckinRepository,
  createDeviceRepository,
  findActiveConsentRepository,
  findCheckinByEventRepository,
  findDeviceByIdRepository,
  findDeviceByTokenHashRepository,
  findEnrollmentRepository,
  findFacialSettingsRepository,
  findResponsibleGuardianForFacialRepository,
  findStudentClassForFacialRepository,
  findStudentDateCheckinRepository,
  findStudentForFacialRepository,
  listCheckinsRepository,
  listConsentsRepository,
  listDevicesRepository,
  listFacialStudentsOverviewRepository,
  markCheckinAttendanceAppliedRepository,
  revokeActiveConsentRepository,
  revokeDeviceRepository,
  rotateDeviceTokenRepository,
  touchDeviceRepository,
  updateFacialSettingsRepository,
  upsertActiveConsentRepository,
  upsertEnrollmentRepository,
  upsertFacialAttendancePresentRepository,
} from './facial.repository'
import type { FacialAttendanceMode, FacialCheckin, FacialEnrollment } from '../../db/schema/facial'

export class FacialError extends Error {
  readonly statusCode: number
  constructor(message: string, statusCode = 400) {
    super(message)
    this.name = 'FacialError'
    this.statusCode = statusCode
  }
}

export type AgeGroup = 'child' | 'teen' | 'adult'

export function computeAgeGroup(birthDate: string | null | undefined, now = new Date()): AgeGroup {
  if (!birthDate) return 'child'
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate)
  if (!match) return 'child'
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  let age = now.getUTCFullYear() - year
  const currentMonth = now.getUTCMonth() + 1
  const currentDay = now.getUTCDate()
  if (currentMonth < month || (currentMonth === month && currentDay < day)) age -= 1
  if (age < 0 || age > 130) return 'child'
  if (age < 12) return 'child'
  if (age < 18) return 'teen'
  return 'adult'
}

function formatDateInTimezone(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

export function hashDeviceToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex')
}

function generateDeviceToken(): { token: string; hash: string } {
  const token = `fdev_${randomBytes(32).toString('base64url')}`
  return { token, hash: hashDeviceToken(token) }
}

function validateFiles(files: EngineFile[], min: number, max: number) {
  if (files.length < min || files.length > max) {
    throw new FacialError(`Envie de ${min} a ${max} imagens JPEG ou PNG`, 422)
  }
  for (const file of files) {
    if (file.mimetype !== 'image/jpeg' && file.mimetype !== 'image/png') {
      throw new FacialError('Use somente imagens JPEG ou PNG', 422)
    }
    if (file.buffer.length === 0) {
      throw new FacialError('Arquivo de imagem vazio', 422)
    }
    if (file.buffer.length > 8 * 1024 * 1024) {
      throw new FacialError('Cada imagem deve ter no máximo 8 MiB', 422)
    }
  }
}

async function requireStudent(schoolId: string, studentId: string) {
  const student = await findStudentForFacialRepository(schoolId, studentId)
  if (!student || student.deletedAt) throw new FacialError('Aluno não encontrado', 404)
  return student
}

function assertEngineConfigured() {
  if (!env.FACIAL_ENGINE_URL || !env.FACIAL_ENGINE_API_KEY) {
    throw new FacialError('Motor de reconhecimento facial não configurado', 503)
  }
}

export async function getFacialSettingsService(schoolId: string) {
  const settings = await findFacialSettingsRepository(schoolId)
  if (!settings) throw new FacialError('Escola não encontrada', 404)
  return {
    ...settings,
    facialAttendanceMode: 'auto_present' as const,
    engineConfigured: Boolean(env.FACIAL_ENGINE_URL && env.FACIAL_ENGINE_API_KEY),
  }
}

export async function updateFacialSettingsService(
  schoolId: string,
  input: {
    timezone?: string
    facialRecognitionEnabled?: boolean
  },
) {
  await getFacialSettingsService(schoolId)
  if (input.timezone) {
    try {
      new Intl.DateTimeFormat('en-CA', { timeZone: input.timezone }).format(new Date())
    } catch {
      throw new FacialError('Fuso horário inválido', 422)
    }
  }
  return updateFacialSettingsRepository(schoolId, {
    ...input,
    facialAttendanceMode: 'auto_present',
  })
}

export async function listFacialStudentsOverviewService(
  schoolId: string,
  opts: { page?: number; limit?: number; search?: string } = {},
) {
  const page = Math.max(opts.page ?? 1, 1)
  const limit = Math.min(Math.max(opts.limit ?? 10, 1), 100)
  const offset = (page - 1) * limit
  const { studentRows, enrollmentRows, total } =
    await listFacialStudentsOverviewRepository(schoolId, {
      limit,
      offset,
      search: opts.search,
    })
  const enrollmentMap = new Map(enrollmentRows.map((row) => [row.studentId, row]))

  const data = studentRows.map((student) => {
    const enrollment = enrollmentMap.get(student.id)
    return {
      studentId: student.id,
      name: student.name,
      enrollmentCode: student.enrollmentCode,
      enrollmentStatus: student.enrollmentStatus,
      facialEnrollmentStatus: enrollment?.status ?? ('not_enrolled' as const),
      templateCount: enrollment?.templateCount ?? 0,
      lastEnrolledAt: enrollment?.lastEnrolledAt ?? null,
    }
  })

  return { data, total, page, limit }
}

export async function getFacialStatusService(schoolId: string, studentId: string) {
  const student = await requireStudent(schoolId, studentId)
  const [consent, enrollment, consents, settings] = await Promise.all([
    findActiveConsentRepository(schoolId, studentId),
    findEnrollmentRepository(schoolId, studentId),
    listConsentsRepository(schoolId, studentId),
    findFacialSettingsRepository(schoolId),
  ])
  return {
    studentId: student.id,
    studentName: student.name,
    ageGroup: computeAgeGroup(student.birthDate),
    enrollmentStatus: student.enrollmentStatus,
    schoolEnabled: settings?.facialRecognitionEnabled ?? false,
    engineConfigured: Boolean(env.FACIAL_ENGINE_URL && env.FACIAL_ENGINE_API_KEY),
    consentActive: Boolean(consent),
    consent: consent ?? null,
    consentHistory: consents,
    enrollment: enrollment ?? null,
  }
}

export async function grantBiometricConsentService(input: {
  schoolId: string
  studentId: string
  userId: string
  guardianName: string
  guardianRelation: string
  verificationMethod: string
  documentRef: string
  termsVersion?: string
}) {
  const student = await requireStudent(input.schoolId, input.studentId)
  const ageGroup = computeAgeGroup(student.birthDate)
  const guardianName = input.guardianName.trim()
  const documentRef = input.documentRef.trim()
  if (!guardianName || !documentRef) {
    throw new FacialError('Informe o nome do responsável/titular e a referência do termo', 422)
  }
  if (ageGroup !== 'adult' && input.guardianRelation === 'titular_adulto') {
    throw new FacialError(
      'Para crianças e adolescentes o consentimento deve ser registrado por pai, mãe ou responsável legal',
      422,
    )
  }
  const existing = await findActiveConsentRepository(input.schoolId, input.studentId)
  return upsertActiveConsentRepository({
    schoolId: input.schoolId,
    studentId: input.studentId,
    guardianName,
    guardianRelation: input.guardianRelation,
    verificationMethod: input.verificationMethod,
    documentRef,
    termsVersion: input.termsVersion?.trim() || 'v1.0',
    createdByUserId: input.userId,
    existingId: existing?.id,
  })
}

export async function revokeBiometricConsentService(
  schoolId: string,
  studentId: string,
) {
  const student = await requireStudent(schoolId, studentId)
  const consent = await findActiveConsentRepository(schoolId, studentId)
  if (!consent) throw new FacialError('Não há consentimento ativo para este aluno', 404)

  const enrollment = await findEnrollmentRepository(schoolId, studentId)
  if (enrollment?.providerPersonId) {
    assertEngineConfigured()
    await facialEngineRevokeConsent(schoolId, Number(enrollment.providerPersonId))
  }
  await revokeActiveConsentRepository(schoolId, studentId)
  const updated = await upsertEnrollmentRepository({
    schoolId,
    studentId,
    status: 'revoked',
    ageGroup: computeAgeGroup(student.birthDate),
    templateCount: 0,
    providerPersonId: enrollment?.providerPersonId ?? null,
    lastSyncedAt: new Date(),
  })
  return { revoked: true, enrollment: updated }
}

export async function requestEnrollmentCaptureService(schoolId: string, studentId: string) {
  const settings = await getFacialSettingsService(schoolId)
  if (!settings.facialRecognitionEnabled) {
    throw new FacialError('Reconhecimento facial desabilitado para esta escola', 403)
  }
  const student = await requireStudent(schoolId, studentId)
  if (student.enrollmentStatus !== 'active') {
    throw new FacialError('Aluno não está com matrícula ativa', 409)
  }

  const ageGroup = computeAgeGroup(student.birthDate)
  return upsertEnrollmentRepository({
    schoolId,
    studentId,
    status: 'capture_requested',
    ageGroup,
    lastSyncedAt: new Date(),
  })
}

async function ensureEnrollmentConsentRecord(input: {
  schoolId: string
  student: Awaited<ReturnType<typeof requireStudent>>
  ageGroup: AgeGroup
  userId: string
}) {
  const existing = await findActiveConsentRepository(input.schoolId, input.student.id)
  if (existing) return existing
  const guardian = await findResponsibleGuardianForFacialRepository(input.student.id)
  const guardianName =
    input.ageGroup === 'adult'
      ? input.student.name
      : guardian?.name ||
        input.student.motherName ||
        input.student.fatherName ||
        'Responsável legal'
  return upsertActiveConsentRepository({
    schoolId: input.schoolId,
    studentId: input.student.id,
    guardianName,
    guardianRelation: input.ageGroup === 'adult' ? 'titular_adulto' : 'responsavel_legal',
    verificationMethod: 'portal_autenticado',
    documentRef: `CADASTRO-${input.student.enrollmentCode}`,
    termsVersion: 'v1.0',
    createdByUserId: input.userId,
  })
}

export async function captureEnrollmentService(input: {
  schoolId: string
  studentId: string
  userId: string
  files: EngineFile[]
  begin?: boolean
  finalize?: boolean
}) {
  const settings = await getFacialSettingsService(input.schoolId)
  if (!settings.facialRecognitionEnabled) {
    throw new FacialError('Reconhecimento facial desabilitado para esta escola', 403)
  }
  const student = await requireStudent(input.schoolId, input.studentId)
  if (student.enrollmentStatus !== 'active') {
    throw new FacialError('Aluno não está com matrícula ativa', 409)
  }
  validateFiles(input.files, 1, 5)
  assertEngineConfigured()

  const ageGroup = computeAgeGroup(student.birthDate)
  const existing = await findEnrollmentRepository(input.schoolId, input.studentId)
  const consent = await ensureEnrollmentConsentRecord({
    schoolId: input.schoolId,
    student,
    ageGroup,
    userId: input.userId,
  })
  const enrollWithConsent = async (personId: number) => {
    await facialEngineGrantConsent(input.schoolId, personId, {
      guardianName: consent.guardianName,
      guardianRelation: consent.guardianRelation,
      verificationMethod: consent.verificationMethod,
      documentRef: consent.documentRef,
      termsVersion: consent.termsVersion,
    })

    return facialEngineEnrollFaces(input.schoolId, personId, input.files, {
      begin: input.begin,
      finalize: input.finalize,
    })
  }

  const ensurePerson = () =>
    facialEngineEnsurePerson(input.schoolId, {
      externalId: student.id,
      name: student.name,
      ageGroup,
    })

  const storedPersonId = existing?.providerPersonId ? Number(existing.providerPersonId) : Number.NaN
  const canReusePerson = Number.isInteger(storedPersonId) && storedPersonId > 0

  let personId: number
  let result: Awaited<ReturnType<typeof facialEngineEnrollFaces>>
  if (canReusePerson) {
    try {
      result = await enrollWithConsent(storedPersonId)
      personId = storedPersonId
    } catch (error) {
      if (!(error instanceof FacialEngineError) || error.statusCode !== 404) throw error
      const person = await ensurePerson()
      personId = person.id
      result = await enrollWithConsent(personId)
    }
  } else {
    const person = await ensurePerson()
    personId = person.id
    result = await enrollWithConsent(personId)
  }

  let templateCount = result.templates_created
  let modelVersion: string | null = existing?.modelVersion ?? null
  if (input.finalize) {
    const [health, people] = await Promise.all([
      facialEngineHealth().catch(() => null),
      facialEngineListPeople(input.schoolId).catch(() => []),
    ])
    const refreshed = people.find((item) => item.id === personId)
    templateCount = refreshed
      ? refreshed.face_templates
      : Math.max(existing?.templateCount ?? 0, 5)
    modelVersion = health?.model_version ?? modelVersion
  }

  const enrollment = await upsertEnrollmentRepository({
    schoolId: input.schoolId,
    studentId: input.studentId,
    status: input.finalize ? 'active' : 'capture_requested',
    ageGroup,
    templateCount,
    engine: result.engine,
    modelVersion,
    providerPersonId: String(personId),
    lastEnrolledAt: input.finalize ? new Date() : existing?.lastEnrolledAt ?? null,
    lastSyncedAt: new Date(),
  })

  return {
    enrollment,
    templatesCreated: result.templates_created,
    quality: result.quality,
    engine: result.engine,
  }
}

export async function cancelEnrollmentCaptureService(schoolId: string, studentId: string) {
  const student = await requireStudent(schoolId, studentId)
  const enrollment = await findEnrollmentRepository(schoolId, studentId)
  if (!enrollment) return { cancelled: true, enrollment: null }
  if (enrollment.providerPersonId) {
    assertEngineConfigured()
    await facialEngineCancelEnrollment(schoolId, Number(enrollment.providerPersonId))
  }
  const nextStatus: FacialEnrollment['status'] =
    enrollment.templateCount > 0 ? 'active' : 'not_enrolled'
  const updated = await upsertEnrollmentRepository({
    schoolId,
    studentId,
    status: nextStatus,
    ageGroup: computeAgeGroup(student.birthDate),
    lastSyncedAt: new Date(),
  })
  return { cancelled: true, enrollment: updated }
}

export async function listDevicesService(schoolId: string) {
  return listDevicesRepository(schoolId)
}

export async function createDeviceService(input: {
  schoolId: string
  userId: string
  name: string
  location?: string
}) {
  await getFacialSettingsService(input.schoolId)
  const { token, hash } = generateDeviceToken()
  const device = await createDeviceRepository({
    schoolId: input.schoolId,
    name: input.name,
    location: input.location,
    tokenHash: hash,
    createdByUserId: input.userId,
  })
  return { device, token }
}

export async function rotateDeviceTokenService(schoolId: string, deviceId: string) {
  const existing = await findDeviceByIdRepository(schoolId, deviceId)
  if (!existing) throw new FacialError('Dispositivo não encontrado', 404)
  const { token, hash } = generateDeviceToken()
  const device = await rotateDeviceTokenRepository(deviceId, hash)
  return { device, token }
}

export async function revokeDeviceService(schoolId: string, deviceId: string) {
  const existing = await findDeviceByIdRepository(schoolId, deviceId)
  if (!existing) throw new FacialError('Dispositivo não encontrado', 404)
  return revokeDeviceRepository(schoolId, deviceId)
}

export async function authenticateDeviceService(rawToken: string) {
  if (!rawToken) return null
  const device = await findDeviceByTokenHashRepository(hashDeviceToken(rawToken))
  if (!device || device.status !== 'active') return null
  const settings = await findFacialSettingsRepository(device.schoolId)
  if (!settings?.facialRecognitionEnabled) return null
  await touchDeviceRepository(device.id).catch(() => null)
  return {
    id: device.id,
    schoolId: device.schoolId,
    name: device.name,
    timezone: settings.timezone,
    attendanceMode: 'auto_present' as FacialAttendanceMode,
  }
}

async function applyFacialAttendance(
  schoolId: string,
  studentId: string,
  localDate: string,
) {
  const studentClass = await findStudentClassForFacialRepository(schoolId, studentId)
  if (!studentClass) return false
  await upsertFacialAttendancePresentRepository({
    schoolId,
    classId: studentClass.classId,
    studentId,
    date: localDate,
  })
  return true
}

async function applyAttendanceToCheckin(
  schoolId: string,
  checkin: FacialCheckin,
) {
  const applied = await applyFacialAttendance(schoolId, checkin.studentId, checkin.localDate)
  if (!applied || checkin.attendanceApplied) return checkin
  const updated = await markCheckinAttendanceAppliedRepository(schoolId, checkin.id, true)
  return updated ?? { ...checkin, attendanceApplied: true }
}

export async function recognizeByDeviceService(input: {
  device: { id: string; schoolId: string; name: string; timezone: string; attendanceMode: FacialAttendanceMode }
  files: EngineFile[]
  eventId?: string
}) {
  validateFiles(input.files, 3, 5)
  assertEngineConfigured()
  const engineResult = await facialEngineRecognize(
    input.device.schoolId,
    input.device.id,
    input.files,
  )

  if (engineResult.result !== 'recognized' || !engineResult.person?.external_id) {
    return {
      result: 'unknown' as const,
      reasonCode: 'unknown_or_ambiguous',
      checkinId: null,
      alreadyRecorded: false,
      attendanceApplied: false,
    }
  }

  const studentId = engineResult.person.external_id
  const student = await findStudentForFacialRepository(input.device.schoolId, studentId)
  if (!student || student.deletedAt || student.enrollmentStatus !== 'active') {
    return {
      result: 'unknown' as const,
      reasonCode: 'student_inactive',
      checkinId: null,
      alreadyRecorded: false,
      attendanceApplied: false,
    }
  }
  const occurredAt = new Date()
  const localDate = formatDateInTimezone(occurredAt, input.device.timezone)
  const providerEventId =
    input.eventId?.trim() ||
    `checkin:${input.device.id}:${engineResult.recognition_id ?? randomUUID()}`

  const existing = await findCheckinByEventRepository(input.device.schoolId, providerEventId)
  if (existing) {
    const synced = await applyAttendanceToCheckin(input.device.schoolId, existing)
    return {
      result: 'recognized' as const,
      student: { id: student.id, name: student.name },
      checkinId: synced.id,
      alreadyRecorded: true,
      localDate: synced.localDate,
      attendanceApplied: synced.attendanceApplied,
      distance: synced.distance,
      margin: synced.margin,
      reasonCode: 'recognized',
    }
  }

  const existingToday = await findStudentDateCheckinRepository(
    input.device.schoolId,
    studentId,
    localDate,
  )
  if (existingToday) {
    const synced = await applyAttendanceToCheckin(input.device.schoolId, existingToday)
    return {
      result: 'recognized' as const,
      student: { id: student.id, name: student.name },
      checkinId: synced.id,
      alreadyRecorded: true,
      localDate: synced.localDate,
      attendanceApplied: synced.attendanceApplied,
      distance: synced.distance,
      margin: synced.margin,
      reasonCode: 'recognized',
    }
  }

  const created = await createCheckinRepository({
    schoolId: input.device.schoolId,
    deviceId: input.device.id,
    studentId,
    providerEventId,
    occurredAt,
    localDate,
    distance: engineResult.distance,
    margin: engineResult.margin,
  })
  if (!created) {
    const duplicated =
      (await findCheckinByEventRepository(input.device.schoolId, providerEventId)) ??
      (await findStudentDateCheckinRepository(input.device.schoolId, studentId, localDate))
    const synced = duplicated
      ? await applyAttendanceToCheckin(input.device.schoolId, duplicated)
      : undefined
    return {
      result: 'recognized' as const,
      student: { id: student.id, name: student.name },
      checkinId: synced?.id ?? null,
      alreadyRecorded: true,
      localDate: synced?.localDate ?? localDate,
      attendanceApplied: synced?.attendanceApplied ?? false,
      distance: synced?.distance ?? engineResult.distance,
      margin: synced?.margin ?? engineResult.margin,
      reasonCode: 'recognized',
    }
  }

  const finalCheckin = await applyAttendanceToCheckin(input.device.schoolId, created)

  return {
    result: 'recognized' as const,
    student: { id: student.id, name: student.name },
    checkinId: finalCheckin.id,
    alreadyRecorded: false,
    localDate: finalCheckin.localDate,
    attendanceApplied: finalCheckin.attendanceApplied,
    distance: finalCheckin.distance,
    margin: finalCheckin.margin,
    reasonCode: 'recognized',
  }
}

export async function listCheckinsService(
  schoolId: string,
  filters: { date?: string; studentId?: string; classId?: string; limit?: number; teacherId?: string; includeTechnical?: boolean } = {},
) {
  return listCheckinsRepository(schoolId, filters)
}
