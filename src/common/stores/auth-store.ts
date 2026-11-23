import { create } from 'zustand'

/** User1 = 인재 검색, User2 = 정규화 관리자 */
export type UserRole = 'USER' | 'ADMIN'

interface Session {
  accessToken: string
  role: UserRole
  displayName: string
  /** 만료 시각 (epoch ms) */
  expiresAt: number
}

interface SignInParams {
  accessToken: string
  role: UserRole
  displayName: string
  /** 토큰 유효 시간(초) */
  expiresIn: number
  /** '로그인 상태 유지' — true면 브라우저를 닫아도 유지(localStorage), false면 탭을 닫을 때까지(sessionStorage) */
  remember: boolean
}

interface AuthState {
  accessToken: string | null
  role: UserRole | null
  displayName: string | null
  signIn: (params: SignInParams) => void
  signOut: () => void
}

const STORAGE_KEY = 'jeve.auth'

// 사파리 사생활 보호 모드 등에서는 storage 접근 자체가 throw할 수 있음
function getStorage(remember: boolean): Storage | null {
  try {
    return remember ? window.localStorage : window.sessionStorage
  } catch {
    return null
  }
}

function clearSession() {
  for (const remember of [true, false]) {
    try {
      getStorage(remember)?.removeItem(STORAGE_KEY)
    } catch {
      // 지우지 못해도 메모리 상태는 비워지므로 무시
    }
  }
}

function loadSession(): Session | null {
  for (const remember of [true, false]) {
    try {
      const raw = getStorage(remember)?.getItem(STORAGE_KEY)
      if (!raw) continue
      const session = JSON.parse(raw) as Session
      if (session.expiresAt > Date.now()) return session
    } catch {
      // 깨진 값이면 아래에서 지움
    }
  }
  clearSession()
  return null
}

const initial = loadSession()

export const useAuthStore = create<AuthState>()((set) => ({
  accessToken: initial?.accessToken ?? null,
  role: initial?.role ?? null,
  displayName: initial?.displayName ?? null,
  signIn: ({ accessToken, role, displayName, expiresIn, remember }) => {
    const session: Session = {
      accessToken,
      role,
      displayName,
      expiresAt: Date.now() + expiresIn * 1000,
    }
    clearSession()
    try {
      getStorage(remember)?.setItem(STORAGE_KEY, JSON.stringify(session))
    } catch {
      // 저장 못 하면 새로고침 때 다시 로그인해야 할 뿐, 지금 로그인은 유지
    }
    set({ accessToken, role, displayName })
  },
  signOut: () => {
    clearSession()
    set({ accessToken: null, role: null, displayName: null })
  },
}))
