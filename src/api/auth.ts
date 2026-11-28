import { z } from 'zod'

import { userRoleSchema } from '@/common/types/auth'

import { apiClient } from './client'
import { apiResponseSchema } from './response'

export interface LoginRequest {
  loginId: string
  password: string
  /** '로그인 상태 유지'. false면 서버가 refresh 쿠키를 세션 쿠키로 줌 (브라우저 닫으면 사라짐) */
  remember: boolean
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

/**
 * 인증 요청은 탭 사이 잠금을 쥔 채 보냄(src/api/session.ts). 응답이 안 오면 다른 탭 로그인까지 막히니
 * 시간 제한을 둬서 실패로 끝내고 잠금을 풂
 */
const AUTH_REQUEST = { timeout: 15_000 }

export async function login(body: LoginRequest) {
  const { data } = await apiClient.post<unknown>('/auth/login', body, AUTH_REQUEST)
  return loginApiResponseSchema.parse(data).result
}

/** refresh 쿠키로 access token 재발급. 쿠키가 없거나 만료되면 401 AUTH4002 */
export async function refresh() {
  const { data } = await apiClient.post<unknown>('/auth/refresh', undefined, AUTH_REQUEST)
  return loginApiResponseSchema.parse(data).result
}

/** refresh token 폐기, 쿠키 삭제. access token이 만료됐어도 됨 */
export async function logout() {
  await apiClient.post('/auth/logout', undefined, AUTH_REQUEST)
}
