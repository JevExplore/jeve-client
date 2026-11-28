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
})

export type ReviewCard = z.infer<typeof reviewCardSchema>

const listSchema = apiResponseSchema(z.object({ reviews: z.array(reviewCardSchema) }))
const cardResponseSchema = apiResponseSchema(reviewCardSchema)

/** 서버 한 번 최대 200건 */
const PAGE = 200

/** 열린 카드 전부. 200건씩 마지막(200건보다 적은) 페이지까지 받아 옴. 화면에서 탭 · 검색 · 페이지를 나눔 */
export async function getOpenReviews() {
  const reviews: ReviewCard[] = []
  for (let offset = 0; ; offset += PAGE) {
    const { data } = await apiClient.get<unknown>('/admin/reviews', {
      params: { status: 'open', limit: PAGE, offset },
    })
    const batch = listSchema.parse(data).result.reviews
    reviews.push(...batch)
    // 페이지 사이에 카드가 처리되면 offset이 밀려 같은 카드가 두 번 올 수 있어서 taskId로 한 번만
    if (batch.length < PAGE) return [...new Map(reviews.map((r) => [r.taskId, r])).values()]
  }
}

export interface ReviewDecision {
  action: 'approve' | 'changes_requested'
  decisionRevision: number
  note?: string
  itemIds?: string[]
  projectId?: string
  registerAlias?: boolean
  aliases?: { text: string; itemId: string }[]
}

/** 결정한 사람은 서버가 로그인한 계정으로 넣음 */
export async function decideReview(taskId: number, decision: ReviewDecision) {
  const { data } = await apiClient.post<unknown>(`/admin/reviews/${taskId}/decision`, decision)
  return cardResponseSchema.parse(data).result
}
