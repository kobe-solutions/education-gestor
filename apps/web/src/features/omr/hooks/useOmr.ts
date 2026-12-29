import { useMutation } from '@tanstack/react-query'
import type { OmrPreflightResult, OmrReadResult } from '@education-gestor/types'
import { api, type ApiSuccessResponse } from '../../../lib/api'
import { extractErrorMessage } from '../../../lib/errors'
import { toast } from '../../../lib/toast'

export interface OmrPreflightInput {
  file: Blob
  questions: number
  choices: number
}

export interface OmrReadInput {
  file: Blob
  questions: number
  choices: number
  title?: string
  answerKey?: string
  classId?: string
  assessmentId?: string
  includeOverlay?: boolean
}

export type OmrTemplateFormat = 'pdf' | 'png'
export type OmrTemplatePrintSize = 'A4' | 'A5' | 'A6' | 'A7'

export interface OmrTemplateInput {
  questions: number
  choices: number
  title?: string
  format: OmrTemplateFormat
  printSize: OmrTemplatePrintSize
  copiesPerA4: number
}

function parseFilename(disposition: string | undefined, fallback: string) {
  if (!disposition) return fallback
  const match = /filename="?([^";]+)"?/i.exec(disposition)
  return match?.[1]?.trim() || fallback
}

async function readBlobErrorMessage(error: unknown): Promise<string | null> {
  const data = (error as { response?: { data?: unknown } })?.response?.data
  if (typeof Blob === 'undefined' || !(data instanceof Blob)) return null
  const text = await data.text().catch(() => '')
  if (!text) return null
  try {
    const parsed = JSON.parse(text) as { error?: unknown; message?: unknown }
    if (typeof parsed.error === 'string' && parsed.error.trim()) return parsed.error
    if (typeof parsed.message === 'string' && parsed.message.trim()) return parsed.message
  } catch {
    return null
  }
  return null
}

function buildForm(input: OmrPreflightInput | OmrReadInput): FormData {
  const form = new FormData()
  form.append('file', input.file, input.file instanceof File ? input.file.name : 'folha.jpg')
  form.append('questions', String(input.questions))
  form.append('choices', String(input.choices))
  if ('title' in input && input.title) form.append('title', input.title)
  if ('answerKey' in input && input.answerKey) form.append('answer_key', input.answerKey)
  if ('classId' in input && input.classId) form.append('class_id', input.classId)
  if ('assessmentId' in input && input.assessmentId) form.append('assessment_id', input.assessmentId)
  if ('includeOverlay' in input && input.includeOverlay) form.append('include_overlay', 'true')
  return form
}

export function getOmrErrorMessage(error: unknown, fallback: string): string {
  return extractErrorMessage(error, fallback)
}

export function useOmrPreflight() {
  return useMutation({
    mutationFn: async (input: OmrPreflightInput) => {
      const res = await api.post<ApiSuccessResponse<OmrPreflightResult>>('/omr/preflight', buildForm(input))
      return res.data.data
    },
  })
}

export function useOmrRead() {
  return useMutation({
    mutationFn: async (input: OmrReadInput) => {
      const res = await api.post<ApiSuccessResponse<OmrReadResult>>('/omr/read', buildForm(input))
      return res.data.data
    },
    onSuccess: () => {
      toast.success('Leitura concluída. Confira as respostas antes de usar o resultado.')
    },
  })
}

export function useOmrTemplate() {
  return useMutation({
    mutationFn: async (input: OmrTemplateInput) => {
      try {
        const res = await api.get<Blob>('/omr/template', {
          params: {
            questions: input.questions,
            choices: input.choices,
            ...(input.title ? { title: input.title } : {}),
            format: input.format,
            printSize: input.printSize,
            copiesPerA4: input.copiesPerA4,
          },
          responseType: 'blob',
        })
        const disposition = res.headers?.['content-disposition'] as string | undefined
        const fallback = `modelo-gabarito-q${input.questions}-c${input.choices}.${input.format}`
        const filename = parseFilename(disposition, fallback)
        if (typeof document !== 'undefined' && typeof URL.createObjectURL === 'function') {
          const url = URL.createObjectURL(res.data)
          const link = document.createElement('a')
          link.href = url
          link.download = filename
          document.body.appendChild(link)
          link.click()
          link.remove()
          setTimeout(() => URL.revokeObjectURL(url), 0)
        }
        return filename
      } catch (error) {
        const blobMessage = await readBlobErrorMessage(error)
        if (blobMessage) throw new Error(blobMessage)
        throw error
      }
    },
    onSuccess: () => {
      toast.success('Modelo da folha gerado. Confira o download.')
    },
    onError: (err) => {
      const message =
        err instanceof Error && !('response' in err)
          ? err.message
          : extractErrorMessage(err, 'Não foi possível gerar o modelo da folha.')
      toast.error(message)
    },
  })
}
