import { z } from 'zod'

/** 사이드바 이름 최대 길이 (이름 변경) */
export const TITLE_MAX = 60

/** 질문 기록 한 건 — API가 나오면 응답을 이 스키마로 검사 */
export const questionRecordSchema = z.object({
  id: z.string(),
  /** 사이드바에 보이는 이름 (이름 변경으로 바꿀 수 있음) */
  title: z.string(),
  /** 처음 물어본 질문 그대로 (최근 검색 카드에 보임) */
  question: z.string(),
  pinned: z.boolean(),
  /** 결과 인원. 아직 결과가 없으면 비어 있음 */
  resultCount: z.number().int().nonnegative().optional(),
  /** 물어본 때 (ISO 8601) */
  askedAt: z.iso.datetime({ offset: true }),
  /** 마지막으로 이어 묻거나 결과가 바뀐 때 (ISO 8601) */
  updatedAt: z.iso.datetime({ offset: true }).optional(),
})

export type QuestionRecord = z.infer<typeof questionRecordSchema>

/** 이름 변경 입력 검사 */
export const questionTitleSchema = z
  .string()
  .trim()
  .min(1, '이름을 입력해 주세요.')
  .max(TITLE_MAX, `이름은 ${TITLE_MAX}자까지 쓸 수 있어요.`)
