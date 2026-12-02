import { z } from 'zod'

import { userRoleSchema } from '@/common/types/auth'

import { apiClient } from './client'
import { apiResponseSchema } from './response'

const meSchema = z.object({
  userId: z.string(),
  loginId: z.string(),
  displayName: z.string(),
  role: userRoleSchema,
})

const meApiResponseSchema = apiResponseSchema(meSchema)

export type MeProfile = z.infer<typeof meSchema>

const REQUEST_TIMEOUT_MS = 15_000

/** jeve-server GET /api/v1/me (USER, ADMIN) */
export async function getMe(signal?: AbortSignal) {
  const { data } = await apiClient.get<unknown>('/me', {
    signal,
    timeout: REQUEST_TIMEOUT_MS,
  })
  return meApiResponseSchema.parse(data).result
}
