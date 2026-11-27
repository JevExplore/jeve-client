import { create } from 'zustand'

import type { UserRole } from '@/common/types/auth'

/**
 * access token은 메모리에만 둔다. storage에 두면 XSS 한 번에 토큰이 털림.
 * 새로고침하면 HttpOnly refresh 쿠키로 다시 받아옴(src/api/session.ts).
 * storage에는 "복구해도 되는지" 표시만 남김 — '로그인 상태 유지'면 localStorage(브라우저 닫아도),
 * 아니면 sessionStorage(탭 닫으면 사라져서 복구 안 함).
 * 표시에는 로그인한 계정(sub)을 같이 적음. refresh 쿠키는 탭끼리 공유라 다른 탭이 다른 계정으로 로그인하면
 * 쿠키가 바뀌는데, 새로고침 복구 때 이 계정과 비교해서 다른 계정으로 복구되지 않게 함
 */
const RESTORE_KEY = 'jeve.session'
/** 예전 버전이 토큰을 통째로 저장하던 키. 남아 있으면 지움 */
const LEGACY_KEY = 'jeve.auth'

/** 앱 첫 로딩 때 refresh로 복구 중이면 restoring. 라우트 가드(#13)가 이 동안 기다림 */
export type AuthStatus = 'restoring' | 'ready'

export interface SessionTokens {
  accessToken: string
  role: UserRole
  displayName: string
  /** 토큰 유효 시간(초) */
  expiresIn: number
}

interface SignInParams extends SessionTokens {
  /** '로그인 상태 유지' */
  remember: boolean
  /** 로그인을 제출할 때 본 마지막 로그아웃 ID. 복구 표시에 같이 적어서 그 뒤 로그아웃이 있었는지 복구 전에 비교 */
  afterLogoutId: string | null
}

/** 복구 표시 내용: 계정과, 이 세션이 만들어질 때 본 마지막 로그아웃 ID */
export interface RestoreMark {
  accountId: string
  logoutId: string | null
}

interface SignOutOptions {
  /**
   * 복구 표시를 남김. 다른 탭이 다른 계정으로 로그인해서 refresh 쿠키가 바뀐 경우,
   * 이 탭 메모리만 비우고 그 탭의 표시(localStorage)는 건드리지 않음
   */
  keepRestoreMark?: boolean
}

interface AuthState {
  accessToken: string | null
  /** 토큰 sub(user_id). 재발급으로 받은 토큰이 같은 계정인지 비교하는 데 씀 */
  accountId: string | null
  role: UserRole | null
  displayName: string | null
  /** 만료 시각 (epoch ms). 라우트 가드·만료 타이머(#13)에서 씀 */
  expiresAt: number | null
  status: AuthStatus
  /**
   * 로그인, 로그아웃할 때마다 +1. 그 전에 시작한 재발급이나 요청의 결과가
   * 늦게 도착해도 지금 세션을 덮어쓰지 않게 비교하는 값
   */
  sessionVersion: number
  signIn: (params: SignInParams) => void
  /** refresh로 받은 새 토큰. 세션 버전과 '로그인 상태 유지' 선택은 그대로 */
  applyTokens: (tokens: SessionTokens) => void
  signOut: (options?: SignOutOptions) => void
  setStatus: (status: AuthStatus) => void
}

// 사파리 사생활 보호 모드 등에서는 storage 접근 자체가 throw할 수 있음
function storages(): Storage[] {
  try {
    return [window.localStorage, window.sessionStorage]
  } catch {
    return []
  }
}

function forEachStorage(fn: (storage: Storage) => void) {
  for (const storage of storages()) {
    try {
      fn(storage)
    } catch {
      // 못 쓰는 storage는 건너뜀. 메모리 상태는 그대로 맞음
    }
  }
}

function clearRestoreMark() {
  forEachStorage((storage) => {
    storage.removeItem(RESTORE_KEY)
    storage.removeItem(LEGACY_KEY)
  })
}

/** 이 탭 표시(sessionStorage)는 항상, '로그인 상태 유지'면 공용 표시(localStorage)도 */
function writeRestoreMark(remember: boolean, accountId: string | null, logoutId: string | null) {
  clearRestoreMark()
  if (!accountId) return
  const mark = JSON.stringify({ accountId, logoutId })
  try {
    window.sessionStorage.setItem(RESTORE_KEY, mark)
    if (remember) window.localStorage.setItem(RESTORE_KEY, mark)
  } catch {
    // 표시를 못 남기면 새로고침 때 다시 로그인해야 할 뿐
  }
}

/** 공용 표시로 복구한 탭도 이 탭 계정을 고정. 다음 새로고침 때 다른 탭이 바꾼 공용 표시를 따라가지 않게 */
export function pinTabRestoreMark({ accountId, logoutId }: RestoreMark) {
  try {
    window.sessionStorage.setItem(RESTORE_KEY, JSON.stringify({ accountId, logoutId }))
  } catch {
    // 못 남기면 다음 복구는 공용 표시 기준
  }
}

/** 이 탭의 표시(sessionStorage)만 지움. 다른 탭과 같이 쓰는 localStorage 표시는 남김 */
export function clearTabRestoreMark() {
  try {
    window.sessionStorage.removeItem(RESTORE_KEY)
  } catch {
    // 못 지우면 다음 복구 때 계정 비교에서 다시 걸러짐
  }
}

function readMark(storage: Storage): RestoreMark | null {
  try {
    const raw = storage.getItem(RESTORE_KEY)
    if (!raw) return null
    const { accountId, logoutId } = JSON.parse(raw) as { accountId?: unknown; logoutId?: unknown }
    if (typeof accountId !== 'string' || !accountId) return null
    return { accountId, logoutId: typeof logoutId === 'string' ? logoutId : null }
  } catch {
    return null
  }
}

/** 복구 표시. 이 탭 표시(sessionStorage)가 먼저, 없으면 공용 표시(localStorage). 형식이 다르면 null */
export function readRestoreMark(): RestoreMark | null {
  try {
    return readMark(window.sessionStorage) ?? readMark(window.localStorage)
  } catch {
    return null
  }
}

/** 새로고침했을 때 refresh 쿠키로 복구를 시도해도 되는지 */
export function hasRestoreMark() {
  return readRestoreMark() !== null
}

/** JWT의 sub(user_id). 서명 검증은 서버가 하고, 여기서는 같은 계정인지 비교만 함. 형식이 다르면 null */
export function accountIdOf(accessToken: string): string | null {
  try {
    const payload = accessToken.split('.')[1]
    if (!payload) return null
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const sub: unknown = (JSON.parse(json) as { sub?: unknown }).sub
    return typeof sub === 'string' && sub ? sub : null
  } catch {
    return null
  }
}

// 예전 버전이 남긴 토큰은 바로 지움 (복구는 refresh 쿠키로만)
forEachStorage((storage) => storage.removeItem(LEGACY_KEY))

const empty = {
  accessToken: null,
  accountId: null,
  role: null,
  displayName: null,
  expiresAt: null,
}

function toState({ accessToken, role, displayName, expiresIn }: SessionTokens) {
  return {
    accessToken,
    accountId: accountIdOf(accessToken),
    role,
    displayName,
    expiresAt: Date.now() + expiresIn * 1000,
  }
}

export const useAuthStore = create<AuthState>()((set) => ({
  ...empty,
  status: hasRestoreMark() ? 'restoring' : 'ready',
  sessionVersion: 0,
  signIn: ({ remember, afterLogoutId, ...tokens }) => {
    writeRestoreMark(remember, accountIdOf(tokens.accessToken), afterLogoutId)
    set((state) => ({
      ...toState(tokens),
      status: 'ready',
      sessionVersion: state.sessionVersion + 1,
    }))
  },
  applyTokens: (tokens) => set({ ...toState(tokens), status: 'ready' }),
  signOut: ({ keepRestoreMark = false } = {}) => {
    if (!keepRestoreMark) clearRestoreMark()
    set((state) => ({ ...empty, status: 'ready', sessionVersion: state.sessionVersion + 1 }))
  },
  setStatus: (status) => set({ status }),
}))
