import axios from 'axios'

import {
  accountIdOf,
  clearTabRestoreMark,
  hasRestoreMark,
  pinTabRestoreMark,
  readRestoreMark,
  type RestoreMark,
  useAuthStore,
} from '@/common/stores/auth-store'

import { login as loginRequest, logout as logoutRequest, refresh, type LoginRequest } from './auth'
import { registerSessionGuard, registerTokenRefresher } from './client'

/**
 * 브라우저당 계정 하나. refresh 쿠키는 탭끼리 하나를 같이 써서, 탭마다 다른 계정을 유지할 수 없음.
 * 한 탭이 로그인, 로그아웃하면 다른 탭에 알리고, 계정이 다른 탭은 메모리를 비움
 */
/** at: 보낸 시각(ms). 로그인, 로그아웃은 탭 사이 잠금으로 차례대로 일어나서 at도 그 순서로 커짐 */
type AuthMessage =
  | { type: 'signed-in'; accountId: string | null; loginId: string | null; at: number }
  | { type: 'signed-out'; logoutId: string | null; at: number }

/**
 * 이 탭이 지금까지 본 가장 최근 로그인, 로그아웃 시각 (메모리). 이보다 앞선 알림은 늦게 온 거라 무시.
 * localStorage로 비교하지 않는 건, 탭마다 프로세스가 달라서 다른 탭이 방금 쓴 값보다
 * BroadcastChannel 알림이 먼저 도착할 수 있어서 (알림을 받은 순간 예전 값을 읽게 됨)
 */
let latestSignedInAt = 0
let latestSignedOutAt = 0

/** 저장된 마지막 로그인, 로그아웃 시각으로 기준을 올림. 탭을 연 뒤, 로그인할 때 불러서 그 전 일의 늦은 알림도 거름 */
function syncLatestFromStorage() {
  latestSignedInAt = Math.max(latestSignedInAt, readLoginRecord()?.at ?? 0)
  latestSignedOutAt = Math.max(latestSignedOutAt, readLogoutRecord()?.at ?? 0)
}

/**
 * 마지막 로그아웃 ID (localStorage, 탭끼리 공유). 로그인은 제출할 때 읽은 값과 비교해서
 * 그사이 어느 탭에서든 로그아웃이 있었는지 봄. 알림은 잠금과 따로 늦게 올 수 있어서 알림 수신 순서에 기대지 않음
 */
const LOGOUT_KEY = 'jeve.logout'

/**
 * 로그아웃 기록. 기존 키(jeve.logout)는 예전 버전 탭도 읽을 수 있게 ID 문자열 그대로 두고,
 * 시각은 따로(jeve.logout.meta) 둠. meta의 ID가 기존 키와 같을 때만 시각을 믿음
 * (예전 버전 탭이 나중에 ID만 바꿨으면 그 로그아웃 시각은 모르니 0)
 */
const LOGOUT_META_KEY = `${LOGOUT_KEY}.meta`

function readLogoutRecord(): { logoutId: string; at: number } | null {
  try {
    const logoutId = window.localStorage.getItem(LOGOUT_KEY)
    if (!logoutId) return null
    let at = 0
    try {
      const meta = JSON.parse(window.localStorage.getItem(LOGOUT_META_KEY) ?? 'null') as {
        logoutId?: unknown
        at?: unknown
      } | null
      if (meta?.logoutId === logoutId && typeof meta.at === 'number') at = meta.at
    } catch {
      // meta가 깨졌으면 시각만 모름
    }
    return { logoutId, at }
  } catch {
    return null
  }
}

function readLogoutId(): string | null {
  return readLogoutRecord()?.logoutId ?? null
}

function writeLogoutRecord(at: number): string | null {
  const logoutId = newId()
  try {
    window.localStorage.setItem(LOGOUT_KEY, logoutId)
  } catch {
    return null
  }
  try {
    window.localStorage.setItem(LOGOUT_META_KEY, JSON.stringify({ logoutId, at }))
  } catch {
    // 시각 기록에 실패해도 ID로 로그아웃은 알림
  }
  return logoutId
}

function newId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`
}

/**
 * 마지막 로그인 기록 (localStorage, '로그인 상태 유지'와 상관없이 항상). 로그인 ID와 계정.
 * - 이것과 다른 signed-in 알림은 더 앞선 로그인이 늦게 온 거라 무시
 * - 보호 요청을 보내기 직전에 이 계정과 비교해서, 알림을 놓친 탭이 예전 계정 토큰으로 요청하지 않게
 */
const LOGIN_KEY = 'jeve.login'

interface LoginRecord {
  loginId: string
  accountId: string | null
  at: number
}

function readLoginRecord(): LoginRecord | null {
  try {
    const raw = window.localStorage.getItem(LOGIN_KEY)
    if (!raw) return null
    const { loginId, accountId, at } = JSON.parse(raw) as {
      loginId?: unknown
      accountId?: unknown
      at?: unknown
    }
    if (typeof loginId !== 'string') return null
    return {
      loginId,
      accountId: typeof accountId === 'string' ? accountId : null,
      at: typeof at === 'number' ? at : 0,
    }
  } catch {
    return null
  }
}

function writeLoginRecord(accountId: string | null, at: number): string | null {
  const loginId = newId()
  try {
    window.localStorage.setItem(LOGIN_KEY, JSON.stringify({ loginId, accountId, at }))
    return loginId
  } catch {
    return null
  }
}

/** 이 탭 세션이 어느 로그아웃 뒤에 만들어졌는지. 그보다 앞선 로그아웃 알림이 늦게 와도 지금 세션을 안 지우게 */
let sessionAfterLogoutId: string | null = null
/** 그 로그아웃의 시각. 같은 밀리초에 다른 탭 로그아웃이 겹쳤을 때 늦게 온 알림을 가리는 데 씀 */
let sessionAfterLogoutAt = 0

/** 새로고침 복구를 시작할 때 읽은 표시. 그사이 다른 탭이 공용 표시를 바꿔도 비교 기준이 흔들리지 않게 */
let restoringMark: RestoreMark | null = null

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
  // 이미 본 것보다 앞선 로그인, 로그아웃의 늦은 알림은 무시 (그 뒤에 다시 로그인했거나 계정이 바뀌었을 수 있음)
  if (!Number.isFinite(message.at)) {
    // 배포 전에 열어 둔 탭이 보낸 시각 없는 알림. 예전처럼 저장된 최신 ID와 비교하고 기준 시각은 안 건드림
    const latestId = message.type === 'signed-in' ? readLoginRecord()?.loginId : readLogoutId()
    const messageId = message.type === 'signed-in' ? message.loginId : message.logoutId
    if (latestId != null && messageId != null && latestId !== messageId) return
  } else if (message.type === 'signed-in') {
    if (message.at < latestSignedInAt) return
    latestSignedInAt = message.at
  } else {
    if (message.at < latestSignedOutAt) return
    latestSignedOutAt = message.at
    // 같은 시각에 ID만 다른 로그아웃 알림: 이 세션이 기준으로 삼은 로그아웃이 아직 최신이면 늦게 온 쪽이라 무시
    if (
      message.at === sessionAfterLogoutAt &&
      message.logoutId !== sessionAfterLogoutId &&
      sessionAfterLogoutId !== null &&
      readLogoutId() === sessionAfterLogoutId
    ) {
      return
    }
  }
  const { accountId, status, signOut } = useAuthStore.getState()
  // 새로고침 복구 중에는 메모리 계정이 아직 없어서 복구를 시작할 때 읽은 계정으로 비교
  const currentAccountId =
    accountId ?? (status === 'restoring' ? (restoringMark?.accountId ?? null) : null)
  if (
    message.type === 'signed-in' &&
    currentAccountId !== null &&
    currentAccountId === message.accountId
  ) {
    return
  }
  // 이 탭 세션이 그 로그아웃 뒤에 만들어졌으면 늦게 온 알림이라 무시 (복구 중이면 복구 시작 때 표시 기준)
  const currentLogoutId =
    status === 'restoring' ? (restoringMark?.logoutId ?? null) : sessionAfterLogoutId
  if (
    message.type === 'signed-out' &&
    message.logoutId !== null &&
    message.logoutId === currentLogoutId
  ) {
    return
  }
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
  // 첫 로딩 복구는 시작할 때 기억한 표시, 그 밖에는 메모리 계정. 기다리는 사이 다른 탭이 바꾼 공용 표시를 따라가지 않게
  const { accountId, status } = useAuthStore.getState()
  const restoring = status === 'restoring'
  const expectedAccountId = restoring ? (restoringMark?.accountId ?? null) : accountId
  // 이 세션이 만들어진 뒤 어느 탭에서든 로그아웃이 있었으면 재발급 안 함. 서버 로그아웃이 실패하고
  // 알림도 놓친 탭이 남은 쿠키로 세션을 연장하지 않게 (복구, 일반 재발급 둘 다, 응답 뒤에도 한 번 더)
  const expectedLogoutId = restoring ? (restoringMark?.logoutId ?? null) : sessionAfterLogoutId
  const canRefresh = () => {
    if (!isCurrent()) return false
    if (expectedLogoutId === readLogoutId()) return true
    clearTabRestoreMark()
    useAuthStore.getState().signOut({ keepRestoreMark: true })
    return false
  }
  if (!canRefresh()) return null
  try {
    const tokens = await refresh()
    if (!canRefresh()) return null
    if (!expectedAccountId || accountIdOf(tokens.accessToken) !== expectedAccountId) {
      clearTabRestoreMark()
      useAuthStore.getState().signOut({ keepRestoreMark: true })
      return null
    }
    useAuthStore.getState().applyTokens(tokens)
    const afterLogoutId = restoring ? (restoringMark?.logoutId ?? null) : sessionAfterLogoutId
    pinTabRestoreMark({ accountId: expectedAccountId, logoutId: afterLogoutId })
    if (restoring) {
      sessionAfterLogoutId = afterLogoutId
      const record = readLogoutRecord()
      sessionAfterLogoutAt = record && record.logoutId === afterLogoutId ? record.at : 0
    }
    return tokens.accessToken
  } catch (error) {
    if (isCurrent()) {
      // 서버가 refresh 쿠키를 거절(401)했을 때만 공용 표시까지 지움. 시간 초과, 503 같은 일시적인 실패는
      // 이 탭만 비우고 '로그인 상태 유지'는 남겨서 연결이 돌아오면 다시 복구되게
      const rejected = axios.isAxiosError(error) && error.response?.status === 401
      useAuthStore.getState().signOut({ keepRestoreMark: !rejected })
    }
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
syncLatestFromStorage()

/**
 * 보호 요청을 보내기 직전 검사. 다른 탭의 알림이 늦거나 없어도(BroadcastChannel 미지원 포함)
 * 공용 로그아웃 ID, 로그인 기록이 이 탭 세션과 다르면 예전 토큰으로 보내지 않고 이 탭을 비움
 */
registerSessionGuard(() => {
  const { accountId, accessToken } = useAuthStore.getState()
  if (!accessToken) return true
  const shared = readLoginRecord()
  const loggedOutElsewhere = sessionAfterLogoutId !== readLogoutId()
  const switchedElsewhere = shared?.accountId != null && shared.accountId !== accountId
  if (!loggedOutElsewhere && !switchedElsewhere) return true
  clearTabRestoreMark()
  useAuthStore.getState().signOut({ keepRestoreMark: true })
  return false
})

/**
 * 앱 첫 로딩 때 한 번. 복구 표시가 있으면 refresh 쿠키로 로그인 상태를 되살림.
 * '로그인 상태 유지'를 안 하고 탭을 닫았으면 표시가 없어서 복구 안 함
 */
export async function restoreSession() {
  if (!hasRestoreMark()) {
    useAuthStore.getState().setStatus('ready')
    return
  }
  restoringMark = readRestoreMark()
  await refreshSession()
}

/**
 * 로그인 요청과 응답 적용을 한 작업으로 줄 세움. 앞에 있던 재발급이 끝난 뒤 보내고,
 * 뒤에 선 재발급은 버전이 바뀌어서 안 보냄. 기다리는 동안 로그아웃했으면 결과를 버리고 실패로 돌려줌
 */
export function loginSession(body: LoginRequest) {
  const { remember } = body
  const generation = logoutGeneration
  const submittedLogout = readLogoutRecord()
  const submittedAfterLogoutId = submittedLogout?.logoutId ?? null
  // 이 탭 로그아웃(세대) 또는 어느 탭이든 제출 뒤 로그아웃(ID)이 있었으면 취소
  const wasLoggedOut = () =>
    generation !== logoutGeneration || readLogoutId() !== submittedAfterLogoutId
  const canceled = () => new DOMException('로그아웃으로 로그인이 취소됨', 'AbortError')
  return enqueueAuth(async () => {
    // 기다리는 동안 로그아웃됐으면 요청 자체를 안 보냄 (보내면 쿠키가 새로 생김)
    if (wasLoggedOut()) throw canceled()
    // remember도 같이 보냄. 서버가 쿠키를 세션 쿠키로 줄지 정함 (재발급 때도 서버가 그대로 이어감)
    const tokens = await loginRequest(body)
    if (wasLoggedOut()) {
      // 응답을 기다리는 사이 로그아웃됨. 브라우저가 이미 받은 쿠키를 같은 잠금 안에서 폐기
      try {
        await logoutRequest()
      } catch {
        // 못 지우면 refresh token 만료로 정리됨
      }
      throw canceled()
    }
    useAuthStore.getState().signIn({ ...tokens, remember, afterLogoutId: submittedAfterLogoutId })
    sessionAfterLogoutId = submittedAfterLogoutId
    sessionAfterLogoutAt = submittedLogout?.at ?? 0
    const signedInAccountId = accountIdOf(tokens.accessToken)
    syncLatestFromStorage()
    latestSignedInAt = Math.max(Date.now(), latestSignedInAt + 1)
    broadcast({
      type: 'signed-in',
      accountId: signedInAccountId,
      loginId: writeLoginRecord(signedInAccountId, latestSignedInAt),
      at: latestSignedInAt,
    })
    return tokens
  })
}

/**
 * 화면은 바로 로그아웃(버전이 올라서 기다리거나 진행 중인 재발급 결과는 버려짐).
 * 서버 로그아웃은 줄 뒤에 세워서, 앞선 로그인, 재발급 응답의 Set-Cookie가 로그아웃 뒤에 쿠키를 되살리지 않게 함
 */
export function logout() {
  logoutGeneration += 1
  syncLatestFromStorage()
  latestSignedOutAt = Math.max(Date.now(), latestSignedOutAt + 1)
  const logoutId = writeLogoutRecord(latestSignedOutAt)
  sessionAfterLogoutId = null
  sessionAfterLogoutAt = 0
  useAuthStore.getState().signOut()
  broadcast({ type: 'signed-out', logoutId, at: latestSignedOutAt })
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
