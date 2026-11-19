import { create } from 'zustand'

/** User1 = 인재 검색, User2 = 정규화 관리자 */
export type UserRole = 'USER' | 'ADMIN'

interface AuthState {
  accessToken: string | null
  role: UserRole | null
  signIn: (accessToken: string, role: UserRole) => void
  signOut: () => void
}

// TODO: 백엔드 인증 방식(쿠키 세션 / JWT)이 정해지면 저장 위치(persist 여부) 결정
export const useAuthStore = create<AuthState>()((set) => ({
  accessToken: null,
  role: null,
  signIn: (accessToken, role) => set({ accessToken, role }),
  signOut: () => set({ accessToken: null, role: null }),
}))
