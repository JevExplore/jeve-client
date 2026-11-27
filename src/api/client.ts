import axios, { type InternalAxiosRequestConfig } from 'axios'

import { hasRestoreMark, useAuthStore } from '@/common/stores/auth-store'

/** 모든 API 호출은 이 인스턴스를 사용 (개발: Vite proxy, 배포: nginx가 /api → Spring Boot). 서버 경로는 /api/v1 */
export const apiClient = axios.create({
  baseURL: '/api/v1',
  headers: { Accept: 'application/json' },
})

/**
 * 토큰을 붙이지 않고, 401이어도 재발급을 시도하지 않는 요청 (baseURL 뒤 경로).
 * 로그인된 상태에서 다시 로그인할 때 기존 토큰이 실리면, 비밀번호를 틀린 401에 기존 세션까지 로그아웃됨
 */
const AUTH_PATHS = new Set(['/auth/login', '/auth/refresh', '/auth/logout'])

/** 재발급 함수는 src/api/session.ts가 등록 (auth.ts → client.ts 순환 import를 피하려고) */
let refreshAccessToken: (() => Promise<string | null>) | null = null

export function registerTokenRefresher(refresher: () => Promise<string | null>) {
  refreshAccessToken = refresher
}

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean }

apiClient.interceptors.request.use((config) => {
  const { accessToken } = useAuthStore.getState()
  if (accessToken && !AUTH_PATHS.has(config.url ?? '')) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = (axios.isAxiosError(error) ? error.config : undefined) as
      RetriableConfig | undefined
    if (
      !axios.isAxiosError(error) ||
      error.response?.status !== 401 ||
      !config ||
      config._retried ||
      AUTH_PATHS.has(config.url ?? '')
    ) {
      return Promise.reject(error)
    }

    // 지금 토큰을 실어 보낸 요청이거나, 새로고침 직후 아직 토큰이 없는 요청만 재발급 시도.
    // 다시 로그인하기 전 토큰으로 보낸 요청이 늦게 받은 401은 지금 세션을 건드리지 않음
    const { accessToken, signOut } = useAuthStore.getState()
    const sentAuthorization = config.headers.Authorization
    const sentCurrentToken = accessToken && sentAuthorization === `Bearer ${accessToken}`
    const beforeRestore = !accessToken && !sentAuthorization && hasRestoreMark()
    if (!sentCurrentToken && !beforeRestore) {
      return Promise.reject(error)
    }

    const newToken = refreshAccessToken ? await refreshAccessToken() : null
    if (!newToken) {
      signOut()
      return Promise.reject(error)
    }
    config._retried = true
    config.headers.Authorization = `Bearer ${newToken}`
    return apiClient(config)
  },
)
