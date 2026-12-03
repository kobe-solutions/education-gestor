import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type ApiSuccessResponse } from '../../../lib/api'
import { useSchoolKey } from '../../../lib/useSchoolKey'

export interface LessonRecord {
  id: string
  teacherId: string
  teacherName: string
  classId: string
  className: string
  subjectId: string
  subjectName: string
  timetableSlotId: string | null
  date: string
  title: string
  topic: string
  description: string | null
  attachments: Array<{ name: string; url: string; contentType: string; size: number }>
  createdAt: string
}

export interface LessonRecordSummary {
  month: string
  planned: number
  registered: number
  pending: number
  future: number
  rate: number
}

export function useLessonRecordSummary(month?: string) {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['lesson-record-summary', schoolKey, month],
    queryFn: async () => (await api.get<ApiSuccessResponse<LessonRecordSummary>>('/lesson-records/summary', { params: month ? { month } : {} })).data.data,
    enabled,
    staleTime: 60_000,
  })
}

export function useLessonRecords(month: string, filters: { teacherId?: string; classId?: string } = {}) {
  const { schoolKey, enabled } = useSchoolKey()
  const [year, monthNumber] = month.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  return useQuery({
    queryKey: ['lesson-records', schoolKey, month, filters.teacherId, filters.classId],
    queryFn: async () => (await api.get<ApiSuccessResponse<LessonRecord[]>>('/lesson-records', {
      params: { from: `${month}-01`, to: `${month}-${String(lastDay).padStart(2, '0')}`, ...filters },
    })).data.data,
    enabled,
  })
}

export function useCreateLessonRecord() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: FormData | { form: FormData; onProgress?: (percent: number) => void }) => {
      const form = input instanceof FormData ? input : input.form
      const onProgress = input instanceof FormData ? undefined : input.onProgress
      return (
        await api.post<ApiSuccessResponse<LessonRecord>>('/lesson-records', form, {
          onUploadProgress: onProgress
            ? (e) => {
                if (e.total) onProgress(Math.round((e.loaded * 100) / e.total))
              }
            : undefined,
        })
      ).data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lesson-records'] })
      qc.invalidateQueries({ queryKey: ['lesson-record-summary'] })
    },
  })
}

export function useUpdateLessonRecord() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, form, onProgress }: { id: string; form: FormData; onProgress?: (percent: number) => void }) =>
      (
        await api.put<ApiSuccessResponse<LessonRecord>>(`/lesson-records/${id}`, form, {
          onUploadProgress: onProgress
            ? (e) => {
                if (e.total) onProgress(Math.round((e.loaded * 100) / e.total))
              }
            : undefined,
        })
      ).data.data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lesson-records'] })
      qc.invalidateQueries({ queryKey: ['lesson-record-summary'] })
    },
  })
}

export function useDeleteLessonRecord() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/lesson-records/${id}`) },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lesson-records'] })
      qc.invalidateQueries({ queryKey: ['lesson-record-summary'] })
    },
  })
}
