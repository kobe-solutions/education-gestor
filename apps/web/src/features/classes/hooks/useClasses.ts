import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, type ApiSuccessResponse } from '../../../lib/api'
import { useSchoolKey } from '../../../lib/useSchoolKey'
import type { SchoolClass, AcademicPeriod } from '@education-gestor/types'

export function useClasses() {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['classes', schoolKey],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<SchoolClass[]>>('/school-classes')
      return res.data.data
    },
    enabled,
  })
}

export function useClass(id: string) {
  return useQuery({
    queryKey: ['classes', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<SchoolClass>>(`/school-classes/${id}`)
      return res.data.data
    },
    enabled: !!id,
  })
}

interface ClassInput {
  name: string
  shift: string
  serieId?: string | null
  academicYearId?: string | null
}

export function useCreateClass() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: ClassInput) => {
      const res = await api.post<ApiSuccessResponse<SchoolClass>>('/school-classes', data)
      return res.data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['classes'] }),
  })
}

export function useUpdateClass(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: Partial<ClassInput>) => {
      const res = await api.put<ApiSuccessResponse<SchoolClass>>(`/school-classes/${id}`, data)
      return res.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['classes'] })
      qc.invalidateQueries({ queryKey: ['classes', id] })
    },
  })
}

export function useDeleteClass() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/school-classes/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['classes'] }),
  })
}

export function useAddStudentToClass(classId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (studentId: string) => {
      await api.post(`/school-classes/${classId}/students`, { id: studentId })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['classes', classId] }),
  })
}

export function useRemoveStudentFromClass(classId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (studentId: string) => {
      await api.delete(`/school-classes/${classId}/students/${studentId}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['classes', classId] }),
  })
}

export function useAcademicPeriods() {
  return useQuery({
    queryKey: ['academic-periods'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AcademicPeriod[]>>('/academic-periods')
      return res.data.data
    },
  })
}

export interface ClassPeriod {
  id: string
  schoolId: string
  name: string
  startTime: string
  endTime: string
  order: number
}

export function useClassPeriods() {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['class-periods', schoolKey],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<ClassPeriod[]>>('/class-periods')
      return res.data.data
    },
    enabled,
  })
}

export function useCreateClassPeriod() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: { name: string; startTime: string; endTime: string; order: number }) => {
      const res = await api.post<ApiSuccessResponse<ClassPeriod>>('/class-periods', data)
      return res.data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['class-periods'] }),
  })
}

export function useCreateClassPeriodsBatch() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (periods: Array<{ name: string; startTime: string; endTime: string; order: number }>) => {
      try {
        const res = await api.post<ApiSuccessResponse<ClassPeriod[]>>('/class-periods/batch', { periods }, {
          headers: { 'X-Skip-Error-Toast': 'true' },
        })
        return res.data.data
      } catch (error) {
        const status = typeof error === 'object' && error !== null && 'response' in error
          ? (error.response as { status?: number } | undefined)?.status
          : undefined
        if (status !== 404) throw error

        const created: ClassPeriod[] = []
        for (const period of periods) {
          const res = await api.post<ApiSuccessResponse<ClassPeriod>>('/class-periods', period)
          created.push(res.data.data)
        }
        return created
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['class-periods'] }),
  })
}

export function useUpdateClassPeriod() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<{ name: string; startTime: string; endTime: string; order: number }> }) => {
      const res = await api.put<ApiSuccessResponse<ClassPeriod>>(`/class-periods/${id}`, data)
      return res.data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['class-periods'] }),
  })
}

export function useDeleteClassPeriod() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/class-periods/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['class-periods'] }),
  })
}

export function useCreateAcademicPeriod() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: { name: string; startDate: string; endDate: string }) => {
      const res = await api.post<AcademicPeriod>('/academic-periods', data)
      return res.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['academic-periods'] }),
  })
}

interface UpdateAcademicPeriodInput {
  name?: string
  startDate?: string
  endDate?: string
  active?: boolean
}

export function useUpdateAcademicPeriod() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateAcademicPeriodInput }) => {
      const res = await api.put<AcademicPeriod>(`/academic-periods/${id}`, data)
      return res.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['academic-periods'] }),
  })
}

export function useStudentClasses(studentId: string) {
  return useQuery({
    queryKey: ['student-classes', studentId],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ id: string; name: string; shift: string; serieId: string | null }[]>>(
        `/school-classes/students/${studentId}`,
      )
      return res.data.data
    },
    enabled: !!studentId,
  })
}

export function useDeleteAcademicPeriod() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/academic-periods/${id}`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['academic-periods'] }),
  })
}

export function useUnenrollStudent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ classId, studentId }: { classId: string; studentId: string }) => {
      await api.delete(`/school-classes/${classId}/students/${studentId}`)
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['classes', variables.classId] })
      qc.invalidateQueries({ queryKey: ['student-classes', variables.studentId] })
      qc.invalidateQueries({ queryKey: ['classes'] })
    },
  })
}
