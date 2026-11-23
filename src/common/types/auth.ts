import { z } from 'zod'

/** User1 = 인재 검색, User2 = 정규화 관리자 */
export const userRoleSchema = z.enum(['USER', 'ADMIN'])

export type UserRole = z.infer<typeof userRoleSchema>
