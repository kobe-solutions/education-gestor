import { useQuery } from '@tanstack/react-query'
import { api, type ApiSuccessResponse } from '../../../lib/api'
import type { Student, StudentDocument, StudentMedical, Tuition } from '@education-gestor/types'

export interface GuardianStudentSummary {
  id: string
  schoolId: string
  schoolName: string
  name: string
  photoUrl: string | null
  enrollmentCode: string
  enrollmentStatus: string
}

export interface GuardianStudentProfile extends Student {
  medical: StudentMedical | null
  classes: { id: string; name: string; shift: string; serieId: string | null }[]
  tuitions: Tuition[]
  documents: StudentDocument[]
}

export function useGuardianStudents(enabled = true) {
  return useQuery({
    queryKey: ['guardian', 'students'],
    queryFn: async () => (await api.get<ApiSuccessResponse<GuardianStudentSummary[]>>('/guardians/me/students')).data.data,
    enabled,
  })
}

export function useGuardianStudentProfile(studentId: string) {
  return useQuery({
    queryKey: ['guardian', 'students', studentId],
    queryFn: async () => (await api.get<ApiSuccessResponse<GuardianStudentProfile>>(`/guardians/me/students/${studentId}`)).data.data,
    enabled: !!studentId,
  })
}
