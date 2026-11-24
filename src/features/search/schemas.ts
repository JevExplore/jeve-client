import { z } from 'zod'

/** 질문 최대 길이 */
export const QUESTION_MAX = 200

/** 질문 입력 검사 — 앞뒤 공백은 빼고 저장 */
export const questionTextSchema = z
  .string()
  .trim()
  .min(1, '질문을 입력해 주세요.')
  .max(QUESTION_MAX, `질문은 ${QUESTION_MAX}자까지 쓸 수 있어요.`)
