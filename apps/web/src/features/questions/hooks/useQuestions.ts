import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import type { Question, Topic, TopicSummary } from '@education-gestor/types'
import { api, type ApiSuccessResponse } from '../../../lib/api'
import { useApiMutation } from '../../../hooks/useApiMutation'
import { useSchoolKey } from '../../../lib/useSchoolKey'

export type QuestionScope = 'all' | 'mine' | 'shared'

export interface QuestionFilters {
  scope: QuestionScope
  subjectId?: string
  topicId?: string
  authorId?: string
  search?: string
  difficulty?: 'easy' | 'medium' | 'hard' | 'unset'
  page: number
  limit: number
}

export interface QuestionInput {
  topicId: string
  statement: string
  statementImages: string[]
  alternatives: string[]
  alternativeImages: (string | null)[]
  correctIndex: number
  explanation: string | null
  difficulty: 'easy' | 'medium' | 'hard'
  shared: boolean
}

export interface TopicInput {
  subjectId: string
  serieId: string | null
  code: string | null
  name: string
}

// O interceptor do axios já mostra o erro da API; sem isto a mensagem apareceria duas vezes.
const skipErrorToast = { headers: { 'X-Skip-Error-Toast': 'true' } }

export function useQuestions(filters: QuestionFilters) {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['questions', schoolKey, filters],
    queryFn: async () => (await api.get<ApiSuccessResponse<{ data: Question[]; total: number }>>('/questions', {
      params: filters,
    })).data.data,
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useQuestion(id?: string) {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['question', schoolKey, id],
    queryFn: async () => (await api.get<ApiSuccessResponse<Question>>(`/questions/${id}`)).data.data,
    enabled: enabled && !!id,
  })
}

export function useQuestionAuthors() {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['questions', schoolKey, 'authors'],
    queryFn: async () => (await api.get<ApiSuccessResponse<{ id: string; name: string }[]>>('/questions/authors')).data.data,
    enabled,
  })
}

export function useTopics(subjectId: string) {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['topics', schoolKey, subjectId],
    queryFn: async () => (await api.get<ApiSuccessResponse<Topic[]>>('/topics', { params: { subjectId } })).data.data,
    enabled: enabled && !!subjectId,
  })
}

export function useTopicSummaries(subjectId: string) {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['topics-summary', schoolKey, subjectId],
    queryFn: async () => (await api.get<ApiSuccessResponse<TopicSummary[]>>('/topics/summary', {
      params: subjectId ? { subjectId } : undefined,
    })).data.data,
    enabled,
  })
}

export function useTopicSeries() {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['topic-series', schoolKey],
    queryFn: async () => (await api.get<ApiSuccessResponse<{ id: string; name: string; educationLevelName: string }[]>>('/topics/series')).data.data,
    enabled,
  })
}

export function useCreateTopic(onSuccess: (topic: Topic) => void) {
  return useApiMutation({
    mutationFn: async (input: TopicInput) =>
      (await api.post<ApiSuccessResponse<Topic>>('/topics', input, skipErrorToast)).data,
    invalidate: [['topics'], ['topics-summary']],
    onSuccess: ({ data }) => onSuccess(data),
    errorMessage: 'Não foi possível criar o assunto.',
  })
}

const UPLOAD_IMAGE_TIMEOUT_MS = 45_000

export function useUploadQuestionImage() {
  return useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData()
      form.append('file', file)
      const { data } = await api.post<ApiSuccessResponse<{ url: string; key: string }>>('/questions/images', form, {
        headers: { 'X-Skip-Error-Toast': 'true' },
        timeout: UPLOAD_IMAGE_TIMEOUT_MS,
      })
      return data.data
    },
  })
}

export function useSaveQuestion(id: string | undefined, onSuccess: () => void) {
  return useApiMutation({
    mutationFn: async (input: QuestionInput) => (id
      ? await api.put<ApiSuccessResponse<Question>>(`/questions/${id}`, input, skipErrorToast)
      : await api.post<ApiSuccessResponse<Question>>('/questions', input, skipErrorToast)).data,
    invalidate: [['questions'], ['question'], ['topics-summary']],
    onSuccess,
    errorMessage: 'Não foi possível salvar a questão.',
  })
}

export function useShareQuestion() {
  return useApiMutation({
    mutationFn: async ({ id, shared }: { id: string; shared: boolean }) =>
      (await api.patch<ApiSuccessResponse<Question>>(`/questions/${id}/sharing`, { shared }, skipErrorToast)).data,
    invalidate: [['questions'], ['question'], ['topics-summary']],
    errorMessage: 'Não foi possível alterar o compartilhamento.',
  })
}

export function useDeleteQuestion() {
  return useApiMutation({
    mutationFn: async (id: string) =>
      (await api.delete<ApiSuccessResponse<null>>(`/questions/${id}`, skipErrorToast)).data,
    invalidate: [['questions'], ['topics-summary']],
    errorMessage: 'Não foi possível excluir a questão.',
  })
}
