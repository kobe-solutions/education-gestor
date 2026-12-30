import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { api, type ApiSuccessResponse } from '../../../lib/api'
import { useSchoolKey } from '../../../lib/useSchoolKey'
import type { AcademicYear, AcademicPeriod } from '@education-gestor/types'

const ACADEMIC_CONTEXT_KEYS = [
  'academic-years',
  'academic-periods',
  'classes',
  'assessments',
  'grades',
  'grade-configs',
  'dashboard',
  'teacher-dashboard',
  'timetable-slots',
  'student-report',
] as const

export function invalidateAcademicContext(qc: QueryClient) {
  for (const key of ACADEMIC_CONTEXT_KEYS) {
    void qc.invalidateQueries({ queryKey: [key] })
  }
}

export interface ActivateAcademicYearResult {
  year: AcademicYear
  copiedClasses: number
  promotion: {
    promoted: number
    held: number
    terminalSeries: number
    alreadyPlaced: number
    blockedReason?: string
    decisions: Array<{
      studentId: string
      studentName: string
      outcome: 'promoted' | 'held' | 'terminal' | 'already_placed'
      reason: string
      targetClassId?: string
    }>
  }
}

// ─── Anos letivos ─────────────────────────────────────────────────────────────

export function useAcademicYears() {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['academic-years', schoolKey],
    queryFn: async () => (await api.get<ApiSuccessResponse<AcademicYear[]>>('/academic-years')).data.data,
    enabled,
  })
}

export function useActiveAcademicYear() {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['academic-years', 'active', schoolKey],
    queryFn: async () => {
      try {
        return (await api.get<ApiSuccessResponse<AcademicYear>>('/academic-years/active')).data.data
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 404) return null
        throw error
      }
    },
    enabled,
    retry: false,
  })
}

export function useCreateAcademicYear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: {
      year: number
      name: string
      startDate: string
      endDate: string
      registrationStart?: string
      registrationEnd?: string
    }) => (await api.post<ApiSuccessResponse<AcademicYear>>('/academic-years', data)).data,
    onSuccess: () => invalidateAcademicContext(qc),
  })
}

export function useUpdateAcademicYear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: {
      id: string
      data: { name?: string; startDate?: string; endDate?: string; registrationStart?: string | null; registrationEnd?: string | null }
    }) => (await api.put<ApiSuccessResponse<AcademicYear>>(`/academic-years/${id}`, data)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['academic-years'] }),
  })
}

export function useUpdateAcademicYearStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'planning' | 'active' | 'closed' }) =>
      (await api.patch<ApiSuccessResponse<AcademicYear>>(`/academic-years/${id}/status`, { status })).data,
    onSuccess: () => invalidateAcademicContext(qc),
  })
}

export function useActivateAcademicYear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: {
      id: string
      data?: { closeActiveYear?: boolean; copyClassesFromYearId?: string }
    }) =>
      (await api.post<ApiSuccessResponse<ActivateAcademicYearResult>>(`/academic-years/${id}/activate`, data ?? {})).data,
    onSuccess: () => invalidateAcademicContext(qc),
  })
}

export function useDeleteAcademicYear() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.delete<ApiSuccessResponse<null>>(`/academic-years/${id}`)).data,
    onSuccess: () => invalidateAcademicContext(qc),
  })
}

// ─── Períodos letivos ─────────────────────────────────────────────────────────

export function useAcademicPeriods(yearId: string) {
  return useQuery({
    queryKey: ['academic-periods', yearId],
    queryFn: async () => (await api.get<ApiSuccessResponse<AcademicPeriod[]>>(`/academic-years/${yearId}/periods`)).data.data,
    enabled: !!yearId,
  })
}

export function useCreateAcademicPeriod(yearId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: {
      name: string
      type: 'bimestre' | 'trimestre' | 'semestre'
      order: number
      startDate: string
      endDate: string
      gradeClosingDate?: string
    }) => (await api.post<ApiSuccessResponse<AcademicPeriod>>(`/academic-years/${yearId}/periods`, data)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['academic-periods', yearId] }),
  })
}

export function useUpdateAcademicPeriod(yearId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: {
      id: string
      data: { name?: string; type?: string; order?: number; startDate?: string; endDate?: string; gradeClosingDate?: string | null }
    }) => (await api.put<ApiSuccessResponse<AcademicPeriod>>(`/academic-years/${yearId}/periods/${id}`, data)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['academic-periods', yearId] }),
  })
}

export function useDeleteAcademicPeriod(yearId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      (await api.delete<ApiSuccessResponse<null>>(`/academic-years/${yearId}/periods/${id}`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['academic-periods', yearId] }),
  })
}
