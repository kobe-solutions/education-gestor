import type { OmrPreflightResult, OmrReadResult } from '@education-gestor/types'
import { env } from '../env'

export type OmrEngineFile = {
  buffer: Buffer
  mimetype: 'image/jpeg' | 'image/png'
  filename: string
}

export class OmrEngineError extends Error {
  readonly statusCode: number
  readonly code?: string

  constructor(message: string, statusCode = 502, code?: string) {
    super(message)
    this.name = 'OmrEngineError'
    this.statusCode = statusCode
    this.code = code
  }
}

function requireConfig() {
  if (!env.OMR_ENGINE_URL || !env.OMR_ENGINE_API_KEY) {
    throw new OmrEngineError('Serviço de leitura de gabaritos indisponível. Tente novamente em instantes.', 503)
  }
  return {
    baseUrl: env.OMR_ENGINE_URL.replace(/\/+$/, ''),
    apiKey: env.OMR_ENGINE_API_KEY,
  }
}

function appendFile(form: FormData, file: OmrEngineFile) {
  const blob = new Blob([new Uint8Array(file.buffer)], { type: file.mimetype })
  form.append('file', blob, file.filename)
}

function parseEngineError(body: unknown): { code?: string; message?: string } {
  if (typeof body !== 'object' || body === null || !('error' in body)) return {}
  const error = (body as { error?: unknown }).error
  if (typeof error !== 'object' || error === null) return {}
  const record = error as { code?: unknown; message?: unknown }
  return {
    code: typeof record.code === 'string' ? record.code : undefined,
    message: typeof record.message === 'string' ? record.message : undefined,
  }
}

async function postOmr(path: string, form: FormData): Promise<unknown> {
  const { baseUrl, apiKey } = requireConfig()
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), env.OMR_ENGINE_TIMEOUT_MS)
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'X-API-Key': apiKey },
      body: form,
      signal: controller.signal,
    })
    const body: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      const detail = parseEngineError(body)
      throw new OmrEngineError(
        detail.message ?? 'Não foi possível concluir a leitura da folha.',
        response.status,
        detail.code,
      )
    }
    if (body === null) {
      throw new OmrEngineError('O serviço de leitura de gabaritos retornou uma resposta inválida.', 502)
    }
    return body
  } catch (error) {
    if (error instanceof OmrEngineError) throw error
    if (error instanceof Error && error.name === 'AbortError') {
      throw new OmrEngineError('Tempo esgotado ao ler a folha. Tente novamente.', 504)
    }
    throw new OmrEngineError('Serviço de leitura de gabaritos indisponível. Tente novamente em instantes.', 502)
  } finally {
    clearTimeout(timeout)
  }
}

export async function omrEnginePreflight(input: {
  file: OmrEngineFile
  questions: number
  choices: number
}): Promise<OmrPreflightResult> {
  const form = new FormData()
  appendFile(form, input.file)
  form.append('questions', String(input.questions))
  form.append('choices', String(input.choices))
  return (await postOmr('/v1/preflight', form)) as OmrPreflightResult
}

export async function omrEngineRead(input: {
  file: OmrEngineFile
  questions: number
  choices: number
  title?: string
  answerKey?: Array<string | null>
  includeOverlay?: boolean
}): Promise<OmrReadResult> {
  const form = new FormData()
  appendFile(form, input.file)
  form.append('questions', String(input.questions))
  form.append('choices', String(input.choices))
  if (input.title) form.append('title', input.title)
  if (input.answerKey) form.append('answer_key', JSON.stringify(input.answerKey))
  if (input.includeOverlay) form.append('include_overlay', 'true')
  return (await postOmr('/v1/read', form)) as OmrReadResult
}

export type OmrTemplateEngineInput = {
  questions: number
  choices: number
  title?: string
  format: 'pdf' | 'png'
  printSize: 'A4' | 'A5' | 'A6' | 'A7'
  copiesPerA4: number
}

export type OmrTemplateEngineFile = {
  buffer: Buffer
  mimetype: 'application/pdf' | 'image/png'
  filename: string
}

function parseDownloadFilename(header: string | null, fallback: string) {
  if (!header) return fallback
  const match = /filename="?([^";]+)"?/i.exec(header)
  return match?.[1]?.trim() || fallback
}

export async function omrEngineTemplate(
  input: OmrTemplateEngineInput,
): Promise<OmrTemplateEngineFile> {
  const { baseUrl, apiKey } = requireConfig()
  const params = new URLSearchParams({
    questions: String(input.questions),
    choices: String(input.choices),
    format: input.format,
    print_size: input.printSize,
    copies_per_a4: String(input.copiesPerA4),
  })
  if (input.title) params.set('title', input.title)
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), env.OMR_ENGINE_TIMEOUT_MS)
  try {
    const response = await fetch(`${baseUrl}/v1/template?${params.toString()}`, {
      method: 'GET',
      headers: { 'X-API-Key': apiKey },
      signal: controller.signal,
    })
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => null)
      const detail = parseEngineError(body)
      throw new OmrEngineError(
        detail.message ?? 'Não foi possível gerar o modelo da folha.',
        response.status,
        detail.code,
      )
    }
    const mimetype =
      response.headers.get('content-type')?.includes('image/png') ? 'image/png' : 'application/pdf'
    const fallbackName = `template-q${input.questions}-c${input.choices}.${input.format}`
    const filename = parseDownloadFilename(response.headers.get('content-disposition'), fallbackName)
    return {
      buffer: Buffer.from(await response.arrayBuffer()),
      mimetype,
      filename,
    }
  } catch (error) {
    if (error instanceof OmrEngineError) throw error
    if (error instanceof Error && error.name === 'AbortError') {
      throw new OmrEngineError('Tempo esgotado ao gerar o modelo da folha. Tente novamente.', 504)
    }
    throw new OmrEngineError(
      'Serviço de leitura de gabaritos indisponível. Tente novamente em instantes.',
      502,
    )
  } finally {
    clearTimeout(timeout)
  }
}
