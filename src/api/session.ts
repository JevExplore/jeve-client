import { accountIdOf, hasRestoreMark, useAuthStore } from '@/common/stores/auth-store'

import { logout as logoutRequest, refresh } from './auth'
import { registerTokenRefresher } from './client'

/**
 * 진행 중인 재발급. 같은 세션 버전 안에서만 나눠 씀 (동시에 여러 요청이 401을 받아도 refresh는 1번).
 * 로그인, 로그아웃으로 버전이 바뀌면 새 재발급은 따로 시작함
 */
let inFlight: { version: number; promise: Promise<string | null> } | null = null

/**
 * refresh 쿠키로 새 access token을 받아 store에 넣음. 성공, 실패 처리는 여기서만 함.
 * - 시작한 뒤 로그인, 로그아웃이 있었으면(버전이 바뀜) 결과를 버림. 늦은 응답이 새 세션을 덮지 않게
 * - 받은 토큰이 지금 세션과 다른 계정이면(다른 탭이 다른 계정으로 로그인해서 쿠키가 바뀜) 적용하지 않고
 *   이 탭 메모리만 비움. 원래 요청도 다시 보내지 않음
 */
async function runRefresh(version: number): Promise<string | null> {
  const isCurrent = () => useAuthStore.getState().sessionVersion === version
  const expectedAccountId = useAuthStore.getState().accountId
  try {
    const tokens = await refresh()
    if (!isCurrent()) return null
    if (expectedAccountId !== null && accountIdOf(tokens.accessToken) !== expectedAccountId) {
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

  const promise = runRefresh(sessionVersion).finally(() => {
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

/**
 * 진행 중인 재발급이 끝날 때까지 기다림 (결과는 상관없음).
 * 로그인 전에 부름. 늦게 온 재발급 응답의 Set-Cookie가 방금 로그인한 계정의 refresh 쿠키를 덮어쓰지 않게
 */
export async function settlePendingRefresh() {
  await inFlight?.promise
}

/**
 * 화면은 바로 로그아웃(버전이 올라서 진행 중인 재발급 결과는 버려짐).
 * 진행 중인 재발급이 끝난 뒤 서버 로그아웃을 불러야, 늦게 온 재발급 응답의 Set-Cookie가
 * 로그아웃 뒤에 refresh 쿠키를 되살리지 않음
 */
export async function logout() {
  const pending = inFlight?.promise
  useAuthStore.getState().signOut()
  await pending
  try {
    await logoutRequest()
  } catch {
    // 서버에 못 닿아도 이 브라우저의 로그인 상태는 이미 지움 (refresh token은 만료로 정리됨)
  }
}
