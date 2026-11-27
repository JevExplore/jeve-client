import {
  accountIdOf,
  clearTabRestoreMark,
  hasRestoreMark,
  pinTabRestoreMark,
  readRestoreAccountId,
  useAuthStore,
} from '@/common/stores/auth-store'

import { login as loginRequest, logout as logoutRequest, refresh, type LoginRequest } from './auth'
import { registerTokenRefresher } from './client'

/**
 * 브라우저당 계정 하나. refresh 쿠키는 탭끼리 하나를 같이 써서, 탭마다 다른 계정을 유지할 수 없음.
 * 한 탭이 로그인, 로그아웃하면 다른 탭에 알리고, 계정이 다른 탭은 메모리를 비움
 */
type AuthMessage = { type: 'signed-in'; accountId: string | null } | { type: 'signed-out' }

/** 새로고침 복구를 시작할 때 읽은 계정. 그사이 다른 탭이 공용 표시를 바꿔도 비교 기준이 흔들리지 않게 */
let restoringAccountId: string | null = null

/** 로그아웃(이 탭, 다른 탭 알림)마다 +1. 그 전에 보낸 로그인 응답이 늦게 와도 로그아웃을 되돌리지 않게 */
let logoutGeneration = 0

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('jeve.auth')

function broadcast(message: AuthMessage) {
  try {
    channel?.postMessage(message)
  } catch {
    // 알림을 못 보내도 다른 탭은 다음 재발급 때 계정 비교로 걸러짐
  }
}

channel?.addEventListener('message', (event: MessageEvent<AuthMessage>) => {
  const message = event.data
  const { accountId, status, signOut } = useAuthStore.getState()
  // 새로고침 복구 중에는 메모리 계정이 아직 없어서 복구를 시작할 때 읽은 계정으로 비교
  const currentAccountId = accountId ?? (status === 'restoring' ? restoringAccountId : null)
  if (
    message.type === 'signed-in' &&
    currentAccountId !== null &&
    currentAccountId === message.accountId
  ) {
    return
  }
  // 다른 탭의 로그아웃도 이 탭 로그아웃으로 침. 이 탭에서 줄 서 있거나 진행 중인 로그인 결과를 버리게
  if (message.type === 'signed-out') logoutGeneration += 1
  // 다른 계정으로 바뀌었거나 로그아웃됨. 공용 표시는 보낸 탭 것이라 남기고 이 탭 것만 지움
  clearTabRestoreMark()
  signOut({ keepRestoreMark: true })
})

/**
 * 로그인, 재발급, 로그아웃은 응답마다 Set-Cookie로 refresh 쿠키를 바꿈. 겹쳐 보내면 늦게 온 응답이
 * 먼저 끝난 로그인 쿠키를 덮어써서(메모리는 세션 버전으로 막아도 쿠키는 브라우저가 적용함)
 * 탭 안에서는 줄을 세우고, 탭 사이에서는 Web Locks로 한 번에 하나만 보냄
 */
let authQueue: Promise<unknown> = Promise.resolve()

/**
 * Web Locks가 있으면 부르는 즉시 잠금을 요청함. 모든 탭이 요청한 순서대로 하나씩 실행되고, 같은 탭 요청도
 * 이걸로 줄 섬. 탭 안 대기열을 먼저 거치면 다른 탭이 그사이 끼어들어 순서가 바뀜. 잠금이 없는 환경만 탭 안 대기열
 */
function enqueueAuth<T>(work: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && 'locks' in navigator) {
    return navigator.locks.request('jeve.auth', work)
  }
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
 * - 차례를 기다리는 동안이나 응답을 기다리는 동안 로그인, 로그아웃이 있었으면 안 보내거나 결과를 버림
 * - 받은 토큰이 이 탭 계정(메모리 → 이 탭 표시 → 공용 표시)과 다르면 적용하지 않음.
 *   이 탭 메모리와 이 탭 표시만 지우고 공용 표시는 남김
 */
async function runRefresh(version: number): Promise<string | null> {
  const isCurrent = () => useAuthStore.getState().sessionVersion === version
  if (!isCurrent()) return null
  // 첫 로딩 복구는 시작할 때 기억한 계정, 그 밖에는 메모리 계정. 기다리는 사이 다른 탭이 바꾼 공용 표시를 따라가지 않게
  const { accountId, status } = useAuthStore.getState()
  const expectedAccountId = status === 'restoring' ? restoringAccountId : accountId
  try {
    const tokens = await refresh()
    if (!isCurrent()) return null
    if (!expectedAccountId || accountIdOf(tokens.accessToken) !== expectedAccountId) {
      clearTabRestoreMark()
      useAuthStore.getState().signOut({ keepRestoreMark: true })
      return null
    }
    useAuthStore.getState().applyTokens(tokens)
    pinTabRestoreMark(expectedAccountId)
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
  restoringAccountId = readRestoreAccountId()
  await refreshSession()
}

/**
 * 로그인 요청과 응답 적용을 한 작업으로 줄 세움. 앞에 있던 재발급이 끝난 뒤 보내고,
 * 뒤에 선 재발급은 버전이 바뀌어서 안 보냄. 기다리는 동안 로그아웃했으면 결과를 버리고 실패로 돌려줌
 */
export function loginSession(body: LoginRequest & { remember: boolean }) {
  const { remember, ...credentials } = body
  const generation = logoutGeneration
  const canceled = () => new DOMException('로그아웃으로 로그인이 취소됨', 'AbortError')
  return enqueueAuth(async () => {
    // 기다리는 동안 로그아웃됐으면 요청 자체를 안 보냄 (보내면 쿠키가 새로 생김)
    if (generation !== logoutGeneration) throw canceled()
    const tokens = await loginRequest(credentials)
    if (generation !== logoutGeneration) {
      // 응답을 기다리는 사이 로그아웃됨. 브라우저가 이미 받은 쿠키를 같은 잠금 안에서 폐기
      try {
        await logoutRequest()
      } catch {
        // 못 지우면 refresh token 만료로 정리됨
      }
      throw canceled()
    }
    useAuthStore.getState().signIn({ ...tokens, remember })
    broadcast({ type: 'signed-in', accountId: accountIdOf(tokens.accessToken) })
    return tokens
  })
}

/**
 * 화면은 바로 로그아웃(버전이 올라서 기다리거나 진행 중인 재발급 결과는 버려짐).
 * 서버 로그아웃은 줄 뒤에 세워서, 앞선 로그인, 재발급 응답의 Set-Cookie가 로그아웃 뒤에 쿠키를 되살리지 않게 함
 */
export function logout() {
  logoutGeneration += 1
  useAuthStore.getState().signOut()
  broadcast({ type: 'signed-out' })
  return enqueueAuth(async () => {
    try {
      await logoutRequest()
    } catch {
      // 서버에 못 닿아도 이 브라우저의 로그인 상태는 지움 (refresh token은 만료로 정리됨)
    } finally {
      // 이 탭 메모리, 표시를 한 번 더 정리. 다른 탭에 다시 알리지는 않음: 로그아웃 전에 시작된 다른 탭 로그인은
      // 첫 알림으로 이미 취소되고(쿠키도 그 탭이 폐기), 로그아웃 뒤에 시작된 로그인은 살려야 해서
      useAuthStore.getState().signOut()
    }
  })
}
