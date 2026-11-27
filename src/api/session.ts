import { hasRestoreMark, useAuthStore } from '@/common/stores/auth-store'

import { logout as logoutRequest, refresh } from './auth'
import { registerTokenRefresher } from './client'

/** 동시에 여러 요청이 401을 받아도 재발급은 한 번만. 같은 결과를 나눠 씀 */
let inFlight: Promise<string | null> | null = null

/** refresh 쿠키로 새 access token을 받아 store에 넣음. 실패하면 null (store는 호출한 쪽이 정리) */
export function refreshSession() {
  inFlight ??= refresh()
    .then((tokens) => {
      useAuthStore.getState().applyTokens(tokens)
      return tokens.accessToken
    })
    .catch(() => null)
    .finally(() => {
      inFlight = null
    })
  return inFlight
}

registerTokenRefresher(refreshSession)

/**
 * 앱 첫 로딩 때 한 번. 복구 표시가 있으면 refresh 쿠키로 로그인 상태를 되살림.
 * '로그인 상태 유지'를 안 하고 탭을 닫았으면 표시가 없어서 복구 안 함
 */
export async function restoreSession() {
  const { setStatus, signOut } = useAuthStore.getState()
  if (!hasRestoreMark()) {
    setStatus('ready')
    return
  }
  const token = await refreshSession()
  if (!token) signOut()
}

/** 서버의 refresh token을 폐기하고 쿠키를 지운 뒤 메모리, 표시도 비움. 서버가 실패해도 화면은 로그아웃 */
export async function logout() {
  try {
    await logoutRequest()
  } catch {
    // 서버에 못 닿아도 이 브라우저의 로그인 상태는 지움 (refresh token은 만료로 정리됨)
  } finally {
    useAuthStore.getState().signOut()
  }
}
