import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from '../../env'
import { FacialEngineError, facialEngineRecognize } from '../../lib/facialClient'

const originalUrl = env.FACIAL_ENGINE_URL
const originalApiKey = env.FACIAL_ENGINE_API_KEY

beforeEach(() => {
  env.FACIAL_ENGINE_URL = 'http://facial-engine.test'
  env.FACIAL_ENGINE_API_KEY = 'test-key'
})

afterEach(() => {
  env.FACIAL_ENGINE_URL = originalUrl
  env.FACIAL_ENGINE_API_KEY = originalApiKey
  vi.unstubAllGlobals()
})

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('facialEngineRecognize', () => {
  it('inclui o motivo de rejeição mais frequente na mensagem de erro do motor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(422, {
          detail: {
            reason_code: 'insufficient_valid_frames',
            message: 'Quadros válidos insuficientes; ajuste o rosto e tente novamente.',
            frames_valid: 1,
            frames_total: 5,
            rejection_reasons: {
              'Imagem borrada; mantenha o rosto imóvel': 1,
              'Rosto não detectado; centralize o rosto e ajuste a luz': 3,
            },
          },
        }),
      ),
    )

    const error = await facialEngineRecognize('school-id', 'device-id', [
      { buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]), mimetype: 'image/jpeg', filename: 'frame-1.jpg' },
    ]).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(FacialEngineError)
    expect((error as FacialEngineError).statusCode).toBe(422)
    expect((error as FacialEngineError).message).toBe(
      'Quadros válidos insuficientes; ajuste o rosto e tente novamente. (Rosto não detectado; centralize o rosto e ajuste a luz)',
    )
  })

  it('mantém a mensagem quando não há motivos de rejeição detalhados', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(422, {
          detail: { reason_code: 'anti_spoof_failed', message: 'A verificação anti-fraude rejeitou a captura' },
        }),
      ),
    )

    await expect(
      facialEngineRecognize('school-id', 'device-id', [
        { buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]), mimetype: 'image/jpeg', filename: 'frame-1.jpg' },
      ]),
    ).rejects.toMatchObject({
      statusCode: 422,
      message: 'A verificação anti-fraude rejeitou a captura',
    })
  })
})
