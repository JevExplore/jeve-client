import axios, { type InternalAxiosRequestConfig } from 'axios'

import { useAuthStore } from '@/common/stores/auth-store'

/** 모든 API 호출은 이 인스턴스를 사용 (개발: Vite proxy, 배포: nginx가 /api → Spring Boot). 서버 경로는 /api/v1 */
export const apiClient = axios.create({
  baseURL: '/api/v1',
  headers: { Accept: 'application/json' },
  // 새 API에서 timeout을 빠뜨려도 무한정 기다리지 않게 기본값. 오래 걸리는 API(검토 결정, 검색)는 요청마다 따로 줌
  // 검색은 서버가 에이전트를 65초까지 기다리니 그보다 길게
  timeout: 15_000,
  // Spring @RequestParam List는 source=review&source=auto 반복 형식을 받음 (axios 기본값 source[]=review 방지)
  paramsSerializer: { indexes: null },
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

/** 보호 요청을 보내기 직전 이 탭 세션이 아직 유효한지 (session.ts가 등록). false면 보내지 않음 */
let sessionGuard: (() => boolean) | null = null

export function registerSessionGuard(guard: () => boolean) {
  sessionGuard = guard
}

type TrackedConfig = InternalAxiosRequestConfig & {
  _retried?: boolean
  /** 보낼 때의 세션 버전. 로그인, 로그아웃이 끼어들었는지 401 처리 때 비교 */
  _sessionVersion?: number
}

apiClient.interceptors.request.use((config: TrackedConfig) => {
  const { accessToken, sessionVersion } = useAuthStore.getState()
  // 재시도는 처음 보낸 세션 버전을 그대로 씀. 그사이 로그인, 로그아웃이 있었으면 보내기 전에 취소
  if (config._retried && config._sessionVersion !== sessionVersion) {
    throw new axios.CanceledError('재시도 전에 세션이 바뀌어서 요청을 보내지 않음')
  }
  config._sessionVersion ??= sessionVersion
  if (AUTH_PATHS.has(config.url ?? '')) return config
  if (accessToken && sessionGuard && !sessionGuard()) {
    throw new axios.CanceledError('다른 탭에서 로그아웃하거나 계정을 바꿔서 요청을 보내지 않음')
  }
  // 가드가 세션을 비웠을 수 있어서 다시 읽음
  const currentToken = useAuthStore.getState().accessToken
  if (currentToken) {
    config.headers.Authorization = `Bearer ${currentToken}`
  } else {
    // 로그아웃 뒤 재시도 등에서 예전 토큰이 남지 않게
    delete config.headers.Authorization
  }
  return config
})

function retry(config: TrackedConfig) {
  config._retried = true
  // 다시 보낼 때 요청 인터셉터가 지금 토큰을 붙임
  return apiClient(config)
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = (axios.isAxiosError(error) ? error.config : undefined) as
      TrackedConfig | undefined
    if (
      !axios.isAxiosError(error) ||
      error.response?.status !== 401 ||
      !config ||
      config._retried ||
      AUTH_PATHS.has(config.url ?? '')
    ) {
      return Promise.reject(error)
    }

    const { accessToken, sessionVersion } = useAuthStore.getState()
    // 보낸 뒤 로그인, 로그아웃이 있었으면 다른 세션의 요청. 지금 토큰으로 다시 보내지 않음
    if (config._sessionVersion !== sessionVersion) {
      return Promise.reject(error)
    }

    // 같은 세션인데 그사이 토큰이 바뀜(다른 요청이 먼저 재발급함, 복구 전에 토큰 없이 보냄). 지금 토큰으로 한 번 더
    const sentAuthorization = config.headers.Authorization
    if (accessToken && sentAuthorization !== `Bearer ${accessToken}`) {
      return retry(config)
    }

    // 토큰이 없으면 첫 로딩 복구 중일 때만 재발급을 기다림. 로그아웃됐거나 다른 탭 알림으로 비워진 탭이
    // 공용 표시를 따라 다른 계정으로 조용히 바뀌지 않게 (다시 쓰려면 새로고침 → 복구)
    if (!accessToken && useAuthStore.getState().status !== 'restoring') {
      return Promise.reject(error)
    }

    // 지금 토큰이 만료됐거나 아직 복구 전. 재발급 실패, 다른 계정 처리는 refreshSession이 함
    const newToken = refreshAccessToken ? await refreshAccessToken() : null
    if (!newToken) {
      return Promise.reject(error)
    }
    return retry(config)
  },
)
