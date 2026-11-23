import type { UserRole } from '@/common/stores/auth-store'

import { apiClient } from './client'

export interface LoginRequest {
  loginId: string
  password: string
}

/** jeve-server POST /api/auth/login 응답 */
export interface LoginResponse {
  accessToken: string
  /** 토큰 유효 시간(초) */
  expiresIn: number
  role: UserRole
  displayName: string
}

export async function login(body: LoginRequest) {
  const { data } = await apiClient.post<LoginResponse>('/auth/login', body)
  return data
}
