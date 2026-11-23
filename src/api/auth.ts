import { z } from 'zod'

import { userRoleSchema } from '@/common/types/auth'

import { apiClient } from './client'

export interface LoginRequest {
  loginId: string
  password: string
}

/** jeve-server POST /api/auth/login 응답. 모르는 role 등 형식이 다르면 로그인 실패로 처리 */
const loginResponseSchema = z.object({
  accessToken: z.string().min(1),
  /** 토큰 유효 시간(초) */
  expiresIn: z.number().positive(),
  role: userRoleSchema,
  displayName: z.string(),
})

export type LoginResponse = z.infer<typeof loginResponseSchema>

export async function login(body: LoginRequest) {
  const { data } = await apiClient.post<unknown>('/auth/login', body)
  return loginResponseSchema.parse(data)
}
