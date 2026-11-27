import {
  accountIdOf,
  clearTabRestoreMark,
  hasRestoreMark,
  readRestoreAccountId,
  useAuthStore,
} from '@/common/stores/auth-store'

import { login as loginRequest, logout as logoutRequest, refresh, type LoginRequest } from './auth'
import { registerTokenRefresher } from './client'

/**
 * 이 탭의 로그인, 재발급, 로그아웃 요청은 한 줄로 세워서 하나씩 보냄.
 * 응답마다 Set-Cookie로 refresh 쿠키가 바뀌는데, 겹쳐 보내면 늦게 온 응답의 쿠키가
 * 먼저 끝난 로그인 쿠키를 덮어씀 (메모리는 세션 버전으로 막아도 쿠키는 브라우저가 적용함)
 */
let authQueue: Promise<unknown> = Promise.resolve()

function enqueueAuth<T>(work: () => Promise<T>): Promise<T> {
  const result = authQueue.then(work)
  authQueue = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}

/**
 * 진행 중인 재발급. 같은 세션 버전 안에서만 나눠 씀 (동시에 여러 요청이 401을 받아도 refresh는 1번).
 * 로그인, 로그아웃으로 버전이 바뀌면 새 재발급은 따로 시작함
 */
let inFlight: { version: number; promise: Promise<string | null> } | null = null

/**
 * refresh 쿠키로 새 access token을 받아 store에 넣음. 성공, 실패 처리는 여기서만 함.
 * - 줄 서 있는 동안이나 응답을 기다리는 동안 로그인, 로그아웃이 있었으면(버전이 바뀜) 보내지 않거나 결과를 버림
 * - 받은 토큰이 이 탭 계정(메모리, 없으면 복구 표시)과 다르면 적용하지 않음. 다른 탭이 다른 계정으로
 *   로그인해서 쿠키가 바뀐 경우라 이 탭 메모리와 이 탭 표시만 지우고 다른 탭과 같이 쓰는 표시는 남김
 */
async function runRefresh(version: number): Promise<string | null> {
  const isCurrent = () => useAuthStore.getState().sessionVersion === version
  if (!isCurrent()) return null
  const expectedAccountId = useAuthStore.getState().accountId ?? readRestoreAccountId()
  try {
    const tokens = await refresh()
    if (!isCurrent()) return null
    if (!expectedAccountId || accountIdOf(tokens.accessToken) !== expectedAccountId) {
      clearTabRestoreMark()
      useAuthStore.getState().signOut({ keepRestoreMark: true })
      return null
    }
    useAuthStore.getState().applyTokens(tokens)
    return tokens.accessToken
  } catch {
    if (isCurrent()) useAuthStore.getState().signOut()
    return null
  }
}

export function refreshSession(): Promise<string | null> {
  const { sessionVersion } = useAuthStore.getState()
  if (inFlight?.version === sessionVersion) return inFlight.promise

  const promise = enqueueAuth(() => runRefresh(sessionVersion)).finally(() => {
    if (inFlight?.promise === promise) inFlight = null
  })
  inFlight = { version: sessionVersion, promise }
  return promise
}

registerTokenRefresher(refreshSession)

/**
 * 앱 첫 로딩 때 한 번. 복구 표시가 있으면 refresh 쿠키로 로그인 상태를 되살림.
 * '로그인 상태 유지'를 안 하고 탭을 닫았으면 표시가 없어서 복구 안 함
 */
export async function restoreSession() {
  if (!hasRestoreMark()) {
    useAuthStore.getState().setStatus('ready')
    return
  }
  await refreshSession()
}

/** 로그인 요청과 응답 적용을 한 작업으로 줄 세움. 앞에 있던 재발급이 끝난 뒤 보내고, 뒤에 선 재발급은 버전이 바뀌어서 안 보냄 */
export function loginSession(body: LoginRequest & { remember: boolean }) {
  const { remember, ...credentials } = body
  return enqueueAuth(async () => {
    const tokens = await loginRequest(credentials)
    useAuthStore.getState().signIn({ ...tokens, remember })
    return tokens
  })
}

/**
 * 화면은 바로 로그아웃(버전이 올라서 줄 서 있거나 진행 중인 재발급 결과는 버려짐).
 * 서버 로그아웃은 줄 뒤에 세워서, 앞선 재발급 응답의 Set-Cookie가 로그아웃 뒤에 쿠키를 되살리지 않게 함
 */
export function logout() {
  useAuthStore.getState().signOut()
  return enqueueAuth(async () => {
    try {
      await logoutRequest()
    } catch {
      // 서버에 못 닿아도 이 브라우저의 로그인 상태는 이미 지움 (refresh token은 만료로 정리됨)
    }
  })
}
