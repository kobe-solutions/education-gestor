import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api } from '../../../lib/api'
import { toast } from '../../../lib/toast'
import { useOmrPreflight, useOmrRead, useOmrTemplate } from '../../../features/omr/hooks/useOmr'

vi.mock('../../../lib/toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

const mockPost = vi.mocked(api.post)
const mockGet = vi.mocked(api.get)

function axiosRes(data: unknown) {
  return { data: { message: 'ok', status: 200, data } }
}

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
  return Wrapper
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useOmrPreflight', () => {
  it('envia arquivo e modelo em multipart para /omr/preflight', async () => {
    mockPost.mockResolvedValue(
      axiosRes({
        markers: [0, 1, 2, 3],
        expected_markers: [0, 1, 2, 3],
        all_markers_visible: true,
        laplacian_variance: 95.4,
      }) as never,
    )
    const { result } = renderHook(() => useOmrPreflight(), { wrapper: createWrapper() })
    const file = new File(['fake-image'], 'folha.jpg', { type: 'image/jpeg' })

    await act(async () => {
      await result.current.mutateAsync({ file, questions: 10, choices: 5 })
    })

    expect(mockPost).toHaveBeenCalledWith('/omr/preflight', expect.any(FormData))
    const form = mockPost.mock.calls[0]?.[1] as FormData
    expect(form.get('questions')).toBe('10')
    expect(form.get('choices')).toBe('5')
    expect(form.get('file')).toBeInstanceOf(File)
    expect(form.get('title')).toBeNull()
    expect(form.get('answer_key')).toBeNull()
  })
})

describe('useOmrRead', () => {
  it('envia título e gabarito quando informados e devolve o resultado', async () => {
    const readResult = {
      status: 'needs_review',
      review_reasons: ['thresholds_not_calibrated'],
      layout_id: 'omr-a4-v3-q3-c5',
      markers: [0, 1, 2, 3],
      quality: {},
      qr: { state: 'read', payload: { layout_id: 'omr-a4-v3-q3-c5' } },
      attendance: { value: 42, digits: [] },
      answers: [],
      score: { value: 2, max: 3, provisional: true },
      correct_count: 2,
    }
    mockPost.mockResolvedValue(axiosRes(readResult) as never)
    const { result } = renderHook(() => useOmrRead(), { wrapper: createWrapper() })
    const file = new File(['fake-image'], 'folha.png', { type: 'image/png' })

    await act(async () => {
      const data = await result.current.mutateAsync({
        file,
        questions: 3,
        choices: 5,
        title: 'Avaliação bimestral',
        answerKey: 'B,D,C',
        classId: 'class-1',
        assessmentId: 'assessment-1',
      })
      expect(data).toEqual(readResult)
    })

    expect(mockPost).toHaveBeenCalledWith('/omr/read', expect.any(FormData))
    const form = mockPost.mock.calls[0]?.[1] as FormData
    expect(form.get('questions')).toBe('3')
    expect(form.get('choices')).toBe('5')
    expect(form.get('title')).toBe('Avaliação bimestral')
    expect(form.get('answer_key')).toBe('B,D,C')
    expect(form.get('class_id')).toBe('class-1')
    expect(form.get('assessment_id')).toBe('assessment-1')
    expect(toast.success).toHaveBeenCalled()
  })

  it('omite título, gabarito e contexto quando não informados', async () => {
    mockPost.mockResolvedValue(axiosRes({ answers: [] }) as never)
    const { result } = renderHook(() => useOmrRead(), { wrapper: createWrapper() })
    const file = new File(['fake-image'], 'folha.jpg', { type: 'image/jpeg' })

    await act(async () => {
      await result.current.mutateAsync({ file, questions: 5, choices: 4 })
    })

    const form = mockPost.mock.calls[0]?.[1] as FormData
    expect(form.get('title')).toBeNull()
    expect(form.get('answer_key')).toBeNull()
    expect(form.get('class_id')).toBeNull()
    expect(form.get('assessment_id')).toBeNull()
  })
})

describe('useOmrTemplate', () => {
  it('solicita o modelo com parâmetros e faz o download com o nome do servidor', async () => {
    const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' })
    mockGet.mockResolvedValue({
      data: blob,
      headers: { 'content-disposition': 'attachment; filename="template-q3-c4-A4.pdf"' },
    } as never)
    const createObjectURL = vi.fn().mockReturnValue('blob:modelo')
    const revokeObjectURL = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL })
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    const { result } = renderHook(() => useOmrTemplate(), { wrapper: createWrapper() })

    await act(async () => {
      const filename = await result.current.mutateAsync({
        questions: 3,
        choices: 4,
        title: 'Avaliação',
        format: 'pdf',
        printSize: 'A4',
        copiesPerA4: 1,
      })
      expect(filename).toBe('template-q3-c4-A4.pdf')
    })

    expect(mockGet).toHaveBeenCalledWith('/omr/template', {
      params: {
        questions: 3,
        choices: 4,
        title: 'Avaliação',
        format: 'pdf',
        printSize: 'A4',
        copiesPerA4: 1,
      },
      responseType: 'blob',
    })
    expect(createObjectURL).toHaveBeenCalledWith(blob)
    expect(clickSpy).toHaveBeenCalled()
    clickSpy.mockRestore()
  })

  it('extrai a mensagem de erro quando a API responde em blob', async () => {
    const errorBlob = new Blob([JSON.stringify({ error: 'Modelo inválido.' })], { type: 'application/json' })
    mockGet.mockRejectedValue({ response: { data: errorBlob } })
    const { result } = renderHook(() => useOmrTemplate(), { wrapper: createWrapper() })

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          questions: 3,
          choices: 4,
          format: 'png',
          printSize: 'A4',
          copiesPerA4: 1,
        }),
      ).rejects.toThrow('Modelo inválido.')
    })
  })
})
