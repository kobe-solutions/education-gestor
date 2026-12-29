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
