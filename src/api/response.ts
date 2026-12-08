import { isAxiosError } from 'axios'
import { z } from 'zod'

/** jeve-server 공통 응답 `{isSuccess, code, message, result}`. 성공이면 result만 꺼내 씀 */
export function apiResponseSchema<T extends z.ZodType>(result: T) {
  return z.object({
    isSuccess: z.literal(true),
    code: z.string(),
    message: z.string(),
    result,
  })
}

const apiErrorSchema = z.object({
  isSuccess: z.literal(false),
  code: z.string(),
  message: z.string(),
})

/** 실패 응답의 안내 문구 (서버가 화면용으로 준 것). 서버 응답이 아니면 undefined */
export function getApiErrorMessage(error: unknown) {
  if (!isAxiosError(error)) return undefined
  const parsed = apiErrorSchema.safeParse(error.response?.data)
  return parsed.success ? parsed.data.message : undefined
}

/** 실패 응답의 에러 코드 (예: AUTH4001). 서버 응답이 아니거나 형식이 다르면 undefined */
export function getApiErrorCode(error: unknown) {
  if (!isAxiosError(error)) return undefined
  const parsed = apiErrorSchema.safeParse(error.response?.data)
  return parsed.success ? parsed.data.code : undefined
}

/** 서버 응답을 기다리다 요청 제한 시간이 지났는지 확인 */
export function isRequestTimeout(error: unknown) {
  return isAxiosError(error) && (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT')
}
