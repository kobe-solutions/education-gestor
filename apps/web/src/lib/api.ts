import axios from 'axios'
import { toast } from 'sonner'
import { queryClient } from './queryClient'
import { extractErrorMessage } from './errors'

export interface ApiSuccessResponse<T> {
  message: string
  status: number
  data: T
}

export interface ApiErrorResponse {
  error: string
  status: number
}

export const apiBaseUrl = import.meta.env.VITE_API_URL
  || (import.meta.env.PROD && typeof window !== 'undefined' ? `${window.location.origin}/api` : '/api')

export const api = axios.create({
  baseURL: apiBaseUrl,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  const activeSchoolId = sessionStorage.getItem('activeSchoolId')
  if (activeSchoolId) {
    config.headers['X-School-Id'] = activeSchoolId
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const isLoginRequest = error.config?.url === '/sessions'
    const requestHeaders = error.config?.headers
    const skipErrorToast = requestHeaders?.['X-Skip-Error-Toast'] === 'true' || requestHeaders?.['x-skip-error-toast'] === 'true'

    if (status === 401 && !isLoginRequest) {
      localStorage.removeItem('token')
      sessionStorage.clear()
      queryClient.clear()
      window.location.href = '/login'
      return new Promise(() => {})
    }

    if (!skipErrorToast && status === 403) {
      toast.error(extractErrorMessage(error, 'Acesso negado. Você não tem permissão para esta ação.'))
    } else if (!skipErrorToast && status && status >= 500) {
      toast.error(extractErrorMessage(error, 'Erro interno do servidor. Tente novamente mais tarde.'))
    } else if (!skipErrorToast && status && status >= 400 && status < 500) {
      const msg = extractErrorMessage(error)
      if (msg) toast.error(msg)
    }

    return Promise.reject(error)
  },
)
