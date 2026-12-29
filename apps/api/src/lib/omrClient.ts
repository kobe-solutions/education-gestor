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
}): Promise<OmrReadResult> {
  const form = new FormData()
  appendFile(form, input.file)
  form.append('questions', String(input.questions))
  form.append('choices', String(input.choices))
  if (input.title) form.append('title', input.title)
  if (input.answerKey) form.append('answer_key', JSON.stringify(input.answerKey))
  return (await postOmr('/v1/read', form)) as OmrReadResult
}
