import axios from 'axios'

import { useAuthStore } from '@/common/stores/auth-store'

/** 모든 API 호출은 이 인스턴스를 사용 (개발: Vite proxy, 배포: nginx가 /api → Spring Boot). 서버 경로는 /api/v1 */
export const apiClient = axios.create({
  baseURL: '/api/v1',
  headers: { Accept: 'application/json' },
})

/**
 * 토큰을 붙이지 않는 요청 (baseURL 뒤 경로).
 * 로그인된 상태에서 다시 로그인할 때 기존 토큰이 실리면, 비밀번호를 틀린 401에 기존 세션까지 로그아웃됨
 */
const PUBLIC_PATHS = new Set(['/auth/login'])

apiClient.interceptors.request.use((config) => {
  const { accessToken } = useAuthStore.getState()
  if (accessToken && !PUBLIC_PATHS.has(config.url ?? '')) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      // 지금 토큰을 실어 보낸 요청의 401만 로그아웃. 토큰 없이 보낸 요청(로그인 등)이나,
      // 다시 로그인하기 전 토큰으로 보낸 요청이 늦게 받은 401은 지금 세션을 지우지 않음
      const { accessToken, signOut } = useAuthStore.getState()
      const sentAuthorization = error.config?.headers?.Authorization
      if (accessToken && sentAuthorization === `Bearer ${accessToken}`) {
        signOut()
      }
    }
    return Promise.reject(error)
  },
)
