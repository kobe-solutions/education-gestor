import { env } from '../env'

export type FacialEngineHealth = {
  status: string
  models_loaded?: boolean
  engine?: string
  model_version?: string
}

export type FacialEngineRecognition = {
  recognition_id: number | null
  result: 'recognized' | 'unknown'
  person: {
    id: number
    external_id: string | null
    name: string
    class_name?: string | null
  } | null
  distance: number | null
  margin: number | null
  latency_ms?: number
  attendance_recorded?: boolean
  already_recorded_today?: boolean
  reason_code?: string
}

export type FacialEnginePerson = {
  id: number
  external_id: string | null
  name: string
  age_group: string
  active: boolean
  consent_valid: boolean
  face_templates: number
}

export type FacialEngineEnrollmentResult = {
  person_id: number
  templates_created: number
  quality: number
  engine: string
}

export class FacialEngineError extends Error {
  readonly statusCode: number
  constructor(message: string, statusCode = 502) {
    super(message)
    this.name = 'FacialEngineError'
    this.statusCode = statusCode
  }
}

export type EngineFile = {
  buffer: Buffer
  mimetype: string
  filename: string
}

function requireConfig() {
  if (!env.FACIAL_ENGINE_URL || !env.FACIAL_ENGINE_API_KEY) {
    throw new FacialEngineError('Motor de reconhecimento facial não configurado', 503)
  }
  return {
    baseUrl: env.FACIAL_ENGINE_URL.replace(/\/+$/, ''),
    apiKey: env.FACIAL_ENGINE_API_KEY,
  }
}

async function engineFetch(
  path: string,
  schoolId: string,
  init: RequestInit = {},
): Promise<Response> {
  const { baseUrl, apiKey } = requireConfig()
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), env.FACIAL_ENGINE_TIMEOUT_MS)
  try {
    const headers = new Headers(init.headers)
    headers.set('X-API-Key', apiKey)
    headers.set('X-School-Id', schoolId)
    return await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new FacialEngineError('Tempo esgotado ao falar com o motor facial', 504)
    }
    throw new FacialEngineError('Motor de reconhecimento facial indisponível', 502)
  } finally {
    clearTimeout(timeout)
  }
}

type FacialEngineErrorDetail = {
  message?: string
  reason_code?: string
  rejection_reasons?: Record<string, unknown>
}

function topRejectionReason(reasons: Record<string, unknown> | undefined): string | null {
  if (!reasons || typeof reasons !== 'object' || Array.isArray(reasons)) return null
  const sorted = Object.entries(reasons)
    .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
    .sort((left, right) => right[1] - left[1])
  return sorted[0]?.[0] ?? null
}

async function parseError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown }
    if (typeof body.detail === 'string') return body.detail
    if (body.detail && typeof body.detail === 'object') {
      const detail = body.detail as FacialEngineErrorDetail
      const base = detail.message || detail.reason_code || `HTTP ${response.status}`
      const reason = topRejectionReason(detail.rejection_reasons)
      if (!reason || base.includes(reason)) return base
      return `${base} (${reason})`
    }
  } catch {
    // resposta sem JSON
  }
  return `HTTP ${response.status}`
}

function appendFiles(form: FormData, files: EngineFile[]) {
  for (const file of files) {
    const blob = new Blob([new Uint8Array(file.buffer)], { type: file.mimetype })
    form.append('files', blob, file.filename)
  }
}

export async function facialEngineHealth(): Promise<FacialEngineHealth> {
  const { baseUrl } = requireConfig()
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), env.FACIAL_ENGINE_TIMEOUT_MS)
  try {
    const response = await fetch(`${baseUrl}/health`, { signal: controller.signal })
    if (!response.ok) throw new FacialEngineError('Motor facial respondeu com erro', 502)
    return (await response.json()) as FacialEngineHealth
  } catch (error) {
    if (error instanceof FacialEngineError) throw error
    throw new FacialEngineError('Motor de reconhecimento facial indisponível', 502)
  } finally {
    clearTimeout(timeout)
  }
}

export async function facialEngineListPeople(schoolId: string): Promise<FacialEnginePerson[]> {
  const response = await engineFetch('/people', schoolId)
  if (!response.ok) throw new FacialEngineError(await parseError(response), response.status)
  return (await response.json()) as FacialEnginePerson[]
}

export async function facialEngineCreatePerson(
  schoolId: string,
  input: { externalId: string; name: string; ageGroup: string; className?: string | null },
): Promise<FacialEnginePerson> {
  const response = await engineFetch('/people', schoolId, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      external_id: input.externalId,
      name: input.name,
      age_group: input.ageGroup,
      class_name: input.className ?? null,
    }),
  })
  if (!response.ok) throw new FacialEngineError(await parseError(response), response.status)
  return (await response.json()) as FacialEnginePerson
}

export async function facialEngineEnsurePerson(
  schoolId: string,
  input: { externalId: string; name: string; ageGroup: string; className?: string | null },
): Promise<FacialEnginePerson> {
  try {
    return await facialEngineCreatePerson(schoolId, input)
  } catch (error) {
    if (!(error instanceof FacialEngineError) || error.statusCode !== 409) throw error
    const people = await facialEngineListPeople(schoolId)
    const existing = people.find((person) => person.external_id === input.externalId)
    if (!existing) throw new FacialEngineError('Pessoa em conflito não encontrada no motor facial', 409)
    return existing
  }
}

export async function facialEngineGrantConsent(
  schoolId: string,
  personId: number,
  input: {
    guardianName: string
    guardianRelation: string
    verificationMethod: string
    documentRef: string
    termsVersion: string
  },
): Promise<void> {
  const response = await engineFetch(`/people/${personId}/consent`, schoolId, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      guardian_name: input.guardianName,
      guardian_relation: input.guardianRelation,
      guardian_verification_method: input.verificationMethod,
      consent_document_ref: input.documentRef,
      consent_version: input.termsVersion,
    }),
  })
  if (!response.ok) throw new FacialEngineError(await parseError(response), response.status)
}

export async function facialEngineRevokeConsent(schoolId: string, personId: number): Promise<void> {
  const response = await engineFetch(`/people/${personId}/consent/revoke`, schoolId, {
    method: 'POST',
  })
  if (!response.ok && response.status !== 404) {
    throw new FacialEngineError(await parseError(response), response.status)
  }
}

export async function facialEngineDeletePerson(schoolId: string, personId: number): Promise<void> {
  const response = await engineFetch(`/people/${personId}`, schoolId, { method: 'DELETE' })
  if (!response.ok && response.status !== 404) {
    throw new FacialEngineError(await parseError(response), response.status)
  }
}

export async function facialEngineEnrollFaces(
  schoolId: string,
  personId: number,
  files: EngineFile[],
  options: { begin?: boolean; finalize?: boolean } = {},
): Promise<FacialEngineEnrollmentResult> {
  const form = new FormData()
  appendFiles(form, files)
  const params = new URLSearchParams()
  if (options.begin) params.set('begin', 'true')
  if (options.finalize) params.set('finalize', 'true')
  const query = params.toString()
  const response = await engineFetch(
    `/people/${personId}/faces${query ? `?${query}` : ''}`,
    schoolId,
    { method: 'POST', body: form },
  )
  if (!response.ok) throw new FacialEngineError(await parseError(response), response.status)
  return (await response.json()) as FacialEngineEnrollmentResult
}

export async function facialEngineCancelEnrollment(
  schoolId: string,
  personId: number,
): Promise<void> {
  const response = await engineFetch(`/people/${personId}/faces/cancel`, schoolId, {
    method: 'POST',
  })
  if (!response.ok && response.status !== 404) {
    throw new FacialEngineError(await parseError(response), response.status)
  }
}

export async function facialEngineRecognize(
  schoolId: string,
  deviceId: string,
  files: EngineFile[],
): Promise<FacialEngineRecognition> {
  const form = new FormData()
  appendFiles(form, files)
  const response = await engineFetch(
    `/recognize?device_id=${encodeURIComponent(deviceId)}`,
    schoolId,
    { method: 'POST', body: form },
  )
  if (!response.ok) throw new FacialEngineError(await parseError(response), response.status)
  return (await response.json()) as FacialEngineRecognition
}
