import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type ApiSuccessResponse } from '../../../lib/api'

export interface GuardianAccount {
  id: string
  name: string
  email: string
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
    mutationFn: async (input: { name: string; email: string; password: string; studentIds: string[] }) =>
      (await api.post<ApiSuccessResponse<GuardianAccount>>('/guardians', input)).data.data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['guardian-accounts'] }),
  })
}

export function useUpdateGuardianAccount(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { name: string; email: string; studentIds: string[] }) =>
      (await api.put<ApiSuccessResponse<GuardianAccount>>(`/guardians/${id}`, input)).data.data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['guardian-accounts'] }),
  })
}

export function useDeleteGuardianAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/guardians/${id}`) },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['guardian-accounts'] }),
  })
}
