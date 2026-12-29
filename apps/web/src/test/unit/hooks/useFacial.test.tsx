import { afterEach, describe, expect, it, vi } from 'vitest'
import { FacialRequestError, recognizeFacialFrames } from '../../../features/facial/hooks/useFacial'

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('recognizeFacialFrames', () => {
  it('envia os 5 quadros e devolve o resultado do reconhecimento', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        message: 'Reconhecimento facial processado.',
        status: 200,
        data: {
          result: 'recognized',
          student: { id: 'student-1', name: 'Ana' },
          checkinId: 'checkin-1',
          alreadyRecorded: false,
          attendanceApplied: true,
          localDate: '2026-12-29',
          distance: 0.2,
          margin: 0.1,
          reasonCode: 'recognized',
        },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const frames = Array.from({ length: 5 }, () => new Blob(['frame'], { type: 'image/jpeg' }))

    const result = await recognizeFacialFrames('fdev_token', frames)

    expect(result.result).toBe('recognized')
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toContain('/facial/recognize')
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'X-Device-Token': 'fdev_token' })
    expect((init.body as FormData).getAll('files')).toHaveLength(5)
  })

  it('repassa a mensagem de enquadramento enviada pelo servidor em 422', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(422, {
          error:
            'Quadros válidos insuficientes; ajuste o rosto e tente novamente. (Rosto não detectado; centralize o rosto e ajuste a luz)',
          status: 422,
        }),
      ),
    )

    const error = await recognizeFacialFrames('fdev_token', [new Blob(['frame'])]).catch(
      (caught: unknown) => caught,
    )

    expect(error).toBeInstanceOf(FacialRequestError)
    expect((error as FacialRequestError).status).toBe(422)
    expect((error as FacialRequestError).message).toContain('Rosto não detectado')
  })

  it('usa mensagem amigável quando o 422 não traz detalhes', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('unprocessable', { status: 422 })),
    )

    await expect(recognizeFacialFrames('fdev_token', [new Blob(['frame'])])).rejects.toMatchObject({
      status: 422,
      message: 'Não foi possível processar as imagens enviadas. Refaça a leitura.',
    })
  })
})
