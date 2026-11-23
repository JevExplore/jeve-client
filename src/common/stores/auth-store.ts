import { z } from 'zod'
import { create } from 'zustand'

import { userRoleSchema, type UserRole } from '@/common/types/auth'

/** storage에 저장하는 값. 읽을 때 이 형식이 아니면(변조, 예전 형식) 버림 */
const sessionSchema = z.object({
  accessToken: z.string().min(1),
  role: userRoleSchema,
  displayName: z.string(),
  /** 만료 시각 (epoch ms) */
  expiresAt: z.number(),
})

type Session = z.infer<typeof sessionSchema>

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

/** localStorage, sessionStorage 둘 다 (로그인 상태 유지를 바꿔 재로그인하면 반대쪽에 남아 있을 수 있음) */
const BOTH_STORAGES = [true, false] as const

function clearSession() {
  for (const remember of BOTH_STORAGES) {
    // getStorage는 storage 객체 접근만 막아줌. removeItem 자체가 throw하는 경우를 여기서 막음
    try {
      getStorage(remember)?.removeItem(STORAGE_KEY)
    } catch {
      // 지우지 못해도 메모리 상태는 비워지므로 무시
    }
  }
}

function loadSession(): Session | null {
  for (const remember of BOTH_STORAGES) {
    try {
      const raw = getStorage(remember)?.getItem(STORAGE_KEY)
      if (!raw) continue
      const parsed = sessionSchema.safeParse(JSON.parse(raw))
      if (parsed.success && parsed.data.expiresAt > Date.now()) return parsed.data
    } catch {
      // JSON이 깨졌으면 아래에서 지움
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
