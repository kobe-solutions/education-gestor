import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, apiBaseUrl, type ApiSuccessResponse } from '../../../lib/api'
import { useSchoolKey } from '../../../lib/useSchoolKey'
import { toast } from '../../../lib/toast'
import type {
  BiometricConsent,
  FacialCheckin,
  FacialDevice,
  FacialDeviceWithToken,
  FacialEnrollment,
  FacialEnrollmentCaptureResult,
  FacialRecognitionResult,
  FacialSettings,
  FacialStatus,
  FacialStudentsOverviewPage,
  GuardianRelation,
  BiometricVerificationMethod,
} from '@education-gestor/types'

export interface FacialSettingsUpdateInput {
  timezone?: string
  facialRecognitionEnabled?: boolean
}

export interface GrantBiometricConsentInput {
  guardianName: string
  guardianRelation: GuardianRelation
  verificationMethod: BiometricVerificationMethod
  documentRef: string
  termsVersion?: string
}

export function useFacialSettings(enabled = true) {
  const { schoolKey, enabled: schoolEnabled } = useSchoolKey()
  return useQuery({
    queryKey: ['facial', 'settings', schoolKey],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<FacialSettings>>('/schools/facial-settings')
      return res.data.data
    },
    enabled: enabled && schoolEnabled,
  })
}

export function useUpdateFacialSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: FacialSettingsUpdateInput) => {
      const res = await api.put<ApiSuccessResponse<FacialSettings>>('/schools/facial-settings', input)
      return res.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['facial'] })
      toast.success('Configuração facial atualizada.')
    },
  })
}

export interface FacialStudentsOverviewParams {
  page?: number
  limit?: number
  search?: string
}

export function useFacialStudentsOverview(
  params: FacialStudentsOverviewParams = {},
  enabled = true,
) {
  const { schoolKey, enabled: schoolEnabled } = useSchoolKey()
  const page = Math.max(params.page ?? 1, 1)
  const limit = Math.min(Math.max(params.limit ?? 10, 1), 100)
  const search = params.search?.trim() ?? ''
  return useQuery({
    queryKey: ['facial', 'students-overview', schoolKey, page, limit, search],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<FacialStudentsOverviewPage>>('/facial/students', {
        params: { page, limit, ...(search ? { search } : {}) },
      })
      return res.data.data
    },
    enabled: enabled && schoolEnabled,
    placeholderData: keepPreviousData,
  })
}

export function useStudentFacialStatus(studentId: string, enabled = true) {
  const { schoolKey, enabled: schoolEnabled } = useSchoolKey()
  return useQuery({
    queryKey: ['facial', 'student', schoolKey, studentId],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<FacialStatus>>(`/students/${studentId}/facial-status`)
      return res.data.data
    },
    enabled: enabled && schoolEnabled && !!studentId,
  })
}

export function useGrantBiometricConsent(studentId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: GrantBiometricConsentInput) => {
      const res = await api.post<ApiSuccessResponse<BiometricConsent>>(
        `/students/${studentId}/biometric-consent`,
        input,
      )
      return res.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['facial'] })
      toast.success('Consentimento biométrico registrado.')
    },
  })
}

export function useRevokeBiometricConsent(studentId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<ApiSuccessResponse<{ revoked: boolean; enrollment: FacialEnrollment }>>(
        `/students/${studentId}/biometric-consent/revoke`,
      )
      return res.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['facial'] })
      toast.success('Consentimento revogado e modelos faciais removidos.')
    },
  })
}

export function useRequestFacialEnrollment(studentId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<ApiSuccessResponse<FacialEnrollment>>(
        `/students/${studentId}/facial-enrollment/request`,
      )
      return res.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['facial'] })
      toast.success('Captura facial solicitada.')
    },
  })
}

export function useCaptureFacialFrame(studentId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { file: File; begin?: boolean; finalize?: boolean }) => {
      const form = new FormData()
      form.append('files', input.file)
      const params = new URLSearchParams()
      if (input.begin) params.set('begin', 'true')
      if (input.finalize) params.set('finalize', 'true')
      const query = params.toString()
      const res = await api.post<ApiSuccessResponse<FacialEnrollmentCaptureResult>>(
        `/students/${studentId}/facial-enrollment/capture${query ? `?${query}` : ''}`,
        form,
      )
      return res.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['facial'] })
    },
  })
}

export function useCancelFacialEnrollment(studentId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<ApiSuccessResponse<{ cancelled: boolean; enrollment: FacialEnrollment | null }>>(
        `/students/${studentId}/facial-enrollment/cancel`,
      )
      return res.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['facial'] })
      toast.success('Captura facial cancelada.')
    },
  })
}

export function useFacialDevices(enabled = true) {
  const { schoolKey, enabled: schoolEnabled } = useSchoolKey()
  return useQuery({
    queryKey: ['facial', 'devices', schoolKey],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<FacialDevice[]>>('/facial/devices')
      return res.data.data
    },
    enabled: enabled && schoolEnabled,
  })
}

export function useCreateFacialDevice() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { name: string; location?: string }) => {
      const res = await api.post<ApiSuccessResponse<FacialDeviceWithToken>>('/facial/devices', input)
      return res.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['facial', 'devices'] })
    },
  })
}

export function useRotateFacialDeviceToken() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (deviceId: string) => {
      const res = await api.post<ApiSuccessResponse<FacialDeviceWithToken>>(
        `/facial/devices/${deviceId}/rotate`,
      )
      return res.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['facial', 'devices'] })
    },
  })
}

export function useRevokeFacialDevice() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (deviceId: string) => {
      const res = await api.delete<ApiSuccessResponse<FacialDevice>>(`/facial/devices/${deviceId}`)
      return res.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['facial', 'devices'] })
      toast.success('Dispositivo facial revogado.')
    },
  })
}

export function useClassFacialCheckins(classId: string, date: string, enabled = true) {
  const { schoolKey, enabled: schoolEnabled } = useSchoolKey()
  return useQuery({
    queryKey: ['facial', 'class-checkins', schoolKey, classId, date],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<FacialCheckin[]>>(
        `/school-classes/${classId}/facial-checkins`,
        { params: { date } },
      )
      return res.data.data
    },
    enabled: enabled && schoolEnabled && !!classId && !!date,
  })
}

export class FacialRequestError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'FacialRequestError'
    this.status = status
  }
}

export async function recognizeFacialFrames(
  deviceToken: string,
  frames: Blob[],
  eventId?: string,
): Promise<FacialRecognitionResult> {
  const form = new FormData()
  frames.forEach((frame, index) => {
    form.append('files', frame, `frame-${index + 1}.jpg`)
  })
  const query = eventId ? `?event_id=${encodeURIComponent(eventId)}` : ''
  let response: Response
  try {
    response = await fetch(`${apiBaseUrl}/facial/recognize${query}`, {
      method: 'POST',
      headers: { 'X-Device-Token': deviceToken },
      body: form,
    })
  } catch {
    throw new FacialRequestError('Não foi possível conectar ao servidor do Íris.', 0)
  }
  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as { error?: unknown } | null
    const serverMessage = typeof errorBody?.error === 'string' ? errorBody.error.trim() : ''
    const message =
      response.status === 401
        ? 'Token do dispositivo inválido, revogado ou reconhecimento facial desativado para a escola.'
        : response.status === 403
          ? 'Reconhecimento facial desativado para esta escola.'
          : response.status === 429
            ? 'Muitas leituras em pouco tempo. Aguarde um instante e tente novamente.'
            : response.status === 503
              ? 'Reconhecimento facial indisponível no momento.'
              : response.status >= 500
                ? 'Não foi possível processar o reconhecimento facial agora. Tente novamente.'
                : response.status === 422 && serverMessage
                  ? serverMessage
                  : 'Não foi possível processar as imagens enviadas. Refaça a leitura.'
    throw new FacialRequestError(message, response.status)
  }
  const body = (await response.json().catch(() => null)) as
    | ApiSuccessResponse<FacialRecognitionResult>
    | null
  if (!body?.data) {
    throw new FacialRequestError('Resposta inválida do servidor.', response.status)
  }
  return body.data
}
