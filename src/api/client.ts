import axios from 'axios'

import { useAuthStore } from '@/common/stores/auth-store'

/** 모든 API 호출은 이 인스턴스를 사용 (개발: Vite proxy, 배포: nginx가 /api → Spring Boot) */
export const apiClient = axios.create({
  baseURL: '/api',
  headers: { Accept: 'application/json' },
})

apiClient.interceptors.request.use((config) => {
  const { accessToken } = useAuthStore.getState()
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      useAuthStore.getState().signOut()
    }
    return Promise.reject(error)
  },
)
