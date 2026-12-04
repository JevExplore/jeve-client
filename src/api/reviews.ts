import { z } from 'zod'

import { apiClient } from './client'
import { apiResponseSchema } from './response'

/**
 * jeve-server /api/v1/admin/reviews (정규화 서버 검토 카드를 키만 camelCase로 바꾼 것).
 * card 안은 갈래마다 달라서 화면에서 쓰는 칸만 느슨하게 검사하고 나머지는 그대로 둠
 */
const candidateSchema = z.object({ id: z.string(), name: z.string(), prob: z.number().nullable() })

const issueSchema = z.looseObject({
  /** 고객사·프로젝트 카드만 (client | project) */
  field: z.string().optional(),
  reason: z.string(),
  reasonText: z.string().optional(),
  /** 원천 표기 (역할·기술은 조각, 프로젝트는 원천 프로젝트명) */
  target: z.string().nullish(),
  candidates: z.array(candidateSchema).default([]),
})

const cardSchema = z.looseObject({
  /** 역할·기술의 원천 표기 전체 */
  raw: z.string().nullish(),
  /** 사전으로 이미 확정된 조각 (역할·기술) */
  confirmed: z.array(z.looseObject({ id: z.string(), name: z.string() })).default([]),
  issues: z.array(issueSchema).default([]),
  context: z.looseObject({ row: z.record(z.string(), z.unknown()).optional() }).optional(),
  /** 고객사·프로젝트 카드의 판정 단계 (고객사 원천 표기가 여기 있음) */
  steps: z
    .array(z.looseObject({ field: z.string().optional(), text: z.string().optional() }))
    .optional(),
  /** 입사 전 이력인지 (jev는 true · false · 모르면 null). 고객사만 못 정한 카드의 승인 방식을 가르므로 값 모양을 검사함 */
  preHire: z.boolean().nullish(),
  periodStart: z.string().nullish(),
  periodEnd: z.string().nullish(),
  trace: z.looseObject({ time: z.string().optional() }).optional(),
})

export const reviewCardSchema = z.object({
  taskId: z.number().int().positive(),
  personId: z.string(),
  /** identity.person 이름. 없는 사람이면 null */
  personName: z.string().nullish(),
  rowId: z.string(),
  sourceRevision: z.number().int().positive(),
  decisionRevision: z.number().int().positive(),
  branch: z.enum(['client_project', 'tech', 'role']),
  status: z.string(),
  card: cardSchema,
  /** 마지막 결정 (수정 요청 목록의 보낸 메모 · 보낸 사람). 결정 시각은 목록 응답에 없음 */
  lastDecision: z
    .looseObject({
      actor: z.string().nullish(),
      note: z.string().nullish(),
    })
    .nullish(),
})

export type ReviewCard = z.infer<typeof reviewCardSchema>

const listSchema = apiResponseSchema(z.object({ reviews: z.array(reviewCardSchema) }))
/** 결정 응답은 성공 여부만 봄. 호출부가 카드를 안 써서, 저장은 됐는데 카드 모양이 달라 실패로 보이는 일이 없게 */
const decisionResponseSchema = apiResponseSchema(z.unknown())

/** 목록 한 페이지 제한 시간 */
const LIST_PAGE_TIMEOUT_MS = 15_000

/** 서버 한 번 최대 200건 */
const PAGE = 200

/** 페이지를 읽는 사이 목록이 바뀌면 처음부터 다시 받는 횟수 */
const MAX_ATTEMPTS = 3

/** open: 검토 대기, changes_requested: 작성자에게 수정을 요청해 둔 카드 */
export type ReviewStatus = 'open' | 'changes_requested'

async function fetchPage(status: ReviewStatus, offset: number, signal?: AbortSignal) {
  const { data } = await apiClient.get<unknown>('/admin/reviews', {
    params: { status, limit: PAGE, offset },
    signal,
    // 한 페이지 응답이 멈춰도 목록 조회(409·제한 시간 뒤 재조회 포함)가 끝나게
    timeout: LIST_PAGE_TIMEOUT_MS,
  })
  return listSchema.parse(data).result.reviews
}

/**
 * 그 상태의 카드 전부 (정규화 서버가 task_id 순으로 줌). 200건씩 받되 다음 페이지는 앞 페이지 마지막 카드부터 한 건 겹쳐 읽음.
 * 그 카드가 첫 줄이 아니면 그사이 앞쪽 카드가 처리돼서 offset이 밀린 것 → 처음부터 다시 (빠지는 카드가 없게)
 */
async function fetchAllOnce(status: ReviewStatus, signal?: AbortSignal) {
  const reviews: ReviewCard[] = []
  let batch = await fetchPage(status, 0, signal)
  reviews.push(...batch)
  while (batch.length === PAGE) {
    const previous = reviews[reviews.length - 1]
    batch = await fetchPage(status, reviews.length - 1, signal)
    if (batch[0]?.taskId !== previous.taskId) return null
    // 겹쳐 읽은 카드는 나중 응답으로 바꿈 (그사이 버전이 올라갔으면 최신 버전을 씀)
    reviews[reviews.length - 1] = batch[0]
    reviews.push(...batch.slice(1))
    if (batch.length < PAGE) break
  }
  return reviews
}

/**
 * 그 상태의 카드 전부.
 * signal: 계정이 바뀌거나 화면을 떠나면 react-query가 취소함. 남은 페이지를 새 계정 토큰으로 받지 않게
 */
export async function getReviews(status: ReviewStatus, signal?: AbortSignal) {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const reviews = await fetchAllOnce(status, signal)
    if (reviews) return reviews
  }
  throw new Error('검토 목록이 계속 바뀌어서 다 받지 못했어요. 다시 불러와 주세요.')
}

export interface ReviewDecision {
  action: 'approve' | 'changes_requested'
  decisionRevision: number
  note?: string
  itemIds?: string[]
  projectId?: string
  /** 입사 전 이력의 고객사 확정 (preHire와 함께) */
  clientId?: string
  preHire?: boolean
  registerAlias?: boolean
  aliases?: { text: string; itemId: string }[]
}

/** 결정한 사람은 서버가 로그인한 계정으로 넣음 */
/** 결정 요청 제한 시간. 서버→정규화 서버 읽기 제한(30초)보다 조금 길게. 응답 없이 걸려 있으면 세션 제출 잠금이 안 풀려서 */
export const DECISION_TIMEOUT_MS = 40_000

export async function decideReview(taskId: number, decision: ReviewDecision) {
  const { data } = await apiClient.post<unknown>(`/admin/reviews/${taskId}/decision`, decision, {
    timeout: DECISION_TIMEOUT_MS,
  })
  decisionResponseSchema.parse(data)
}
