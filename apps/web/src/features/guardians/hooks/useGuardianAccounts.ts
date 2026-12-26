import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type ApiSuccessResponse } from '../../../lib/api'

export interface GuardianAccount {
  id: string
  name: string
  email: string
  phone: string | null
  role: 'guardian'
  createdAt: string
  updatedAt: string
  students: { id: string; name: string }[]
}

export function useGuardianAccounts() {
  return useQuery({
    queryKey: ['guardian-accounts'],
    queryFn: async () => (await api.get<ApiSuccessResponse<GuardianAccount[]>>('/guardians')).data.data,
  })
}

export function useCreateGuardianAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { name: string; email: string; phone: string; password: string; studentIds: string[] }) =>
      (await api.post<ApiSuccessResponse<GuardianAccount>>('/guardians', input)).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guardian-accounts'] })
      queryClient.invalidateQueries({ queryKey: ['students'] })
    },
  })
}

export function useUpdateGuardianAccount(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { name: string; email: string; phone: string; studentIds: string[] }) =>
      (await api.put<ApiSuccessResponse<GuardianAccount>>(`/guardians/${id}`, input)).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guardian-accounts'] })
      queryClient.invalidateQueries({ queryKey: ['students'] })
    },
  })
}

export function useDeleteGuardianAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/guardians/${id}`) },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guardian-accounts'] })
      queryClient.invalidateQueries({ queryKey: ['students'] })
    },
  })
}
