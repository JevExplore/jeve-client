import { z } from 'zod'

import { userRoleSchema } from '@/common/types/auth'

import { apiClient } from './client'
import { apiResponseSchema } from './response'

export interface LoginRequest {
  loginId: string
  password: string
}

/**
 * jeve-server POST /api/v1/auth/login, /refresh 응답의 result. 모르는 role 등 형식이 다르면 실패로 처리.
 * refresh token은 HttpOnly 쿠키(Path=/api/v1/auth)로만 오가서 JS에서 안 보임
 */
const loginResponseSchema = z.object({
  accessToken: z.string().min(1),
  /** 토큰 유효 시간(초) */
  expiresIn: z.number().positive(),
  role: userRoleSchema,
  displayName: z.string(),
})

export type LoginResponse = z.infer<typeof loginResponseSchema>

const loginApiResponseSchema = apiResponseSchema(loginResponseSchema)

export async function login(body: LoginRequest) {
  const { data } = await apiClient.post<unknown>('/auth/login', body)
  return loginApiResponseSchema.parse(data).result
}

/** refresh 쿠키로 access token 재발급. 쿠키가 없거나 만료되면 401 AUTH4002 */
export async function refresh() {
  const { data } = await apiClient.post<unknown>('/auth/refresh')
  return loginApiResponseSchema.parse(data).result
}

/** refresh token 폐기, 쿠키 삭제. access token이 만료됐어도 됨 */
export async function logout() {
  await apiClient.post('/auth/logout')
}
