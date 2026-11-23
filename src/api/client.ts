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
      // 만료된 토큰으로 보낸 요청이 늦게 401을 받아도, 그 사이 다시 로그인했으면 새 로그인을 지우지 않음
      const { accessToken, signOut } = useAuthStore.getState()
      const sentAuthorization = error.config?.headers?.Authorization
      if (accessToken && sentAuthorization === `Bearer ${accessToken}`) {
        signOut()
      }
    }
    return Promise.reject(error)
  },
)
