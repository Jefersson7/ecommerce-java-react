import axios from 'axios'
import { sessionExpired } from '../features/auth/authSlice'
import { store } from '../store/store'
import { apiClient } from './client'

const SESSION_ENDPOINTS = ['/auth/login', '/auth/register', '/auth/me']

export function setupApiInterceptors() {
  apiClient.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        const url = error.config?.url ?? ''
        if (!SESSION_ENDPOINTS.some((endpoint) => url.startsWith(endpoint))) {
          store.dispatch(sessionExpired())
        }
      }
      return Promise.reject(error)
    },
  )
}
