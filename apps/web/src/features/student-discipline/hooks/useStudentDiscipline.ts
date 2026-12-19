import { useQuery } from '@tanstack/react-query'
import { api, type ApiSuccessResponse } from '../../../lib/api'
import { useApiMutation } from '../../../hooks/useApiMutation'
import { useSchoolKey } from '../../../lib/useSchoolKey'
import type { StudentOccurrence, StudentWarning, WarningSeverity } from '@education-gestor/types'

export interface StudentDisciplineInput {
  title: string
  description: string
  issuedAt: string
}

export interface StudentWarningInput extends StudentDisciplineInput {
  severity: WarningSeverity
}

export interface DisciplineStudentOption {
  id: string
  name: string
}

export function useDisciplineStudents(search: string) {
  const { schoolKey, enabled } = useSchoolKey()
  const normalizedSearch = search.trim()
  return useQuery({
    queryKey: ['student-discipline-students', schoolKey, normalizedSearch],
    queryFn: async () => (await api.get<ApiSuccessResponse<DisciplineStudentOption[]>>('/student-discipline/students', {
      params: { search: normalizedSearch },
    })).data.data,
    enabled: enabled && normalizedSearch.length > 0,
  })
}

export function useStudentWarnings(studentId: string, enabledForRole = true) {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['student-warnings', schoolKey, studentId],
    queryFn: async () => (await api.get<ApiSuccessResponse<StudentWarning[]>>(`/students/${studentId}/warnings`)).data.data,
    enabled: enabled && enabledForRole && !!studentId,
  })
}

export function useStudentOccurrences(studentId: string, enabledForRole = true) {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['student-occurrences', schoolKey, studentId],
    queryFn: async () => (await api.get<ApiSuccessResponse<StudentOccurrence[]>>(`/students/${studentId}/occurrences`)).data.data,
    enabled: enabled && enabledForRole && !!studentId,
  })
}

export function useCreateStudentWarning(studentId: string, onSuccess: () => void) {
  const { schoolKey } = useSchoolKey()
  return useApiMutation({
    mutationFn: async (input: StudentWarningInput) =>
      (await api.post<ApiSuccessResponse<StudentWarning>>(`/students/${studentId}/warnings`, input)).data,
    successMessage: 'Advertência registrada com sucesso.',
    invalidate: [['student-warnings', schoolKey, studentId]],
    onSuccess,
    errorMessage: 'Não foi possível registrar a advertência.',
  })
}

export function useCreateStudentOccurrence(studentId: string, onSuccess: () => void) {
  const { schoolKey } = useSchoolKey()
  return useApiMutation({
    mutationFn: async (input: StudentDisciplineInput) =>
      (await api.post<ApiSuccessResponse<StudentOccurrence>>(`/students/${studentId}/occurrences`, input)).data,
    successMessage: 'Ocorrência registrada com sucesso.',
    invalidate: [['student-occurrences', schoolKey, studentId]],
    onSuccess,
    errorMessage: 'Não foi possível registrar a ocorrência.',
  })
}
