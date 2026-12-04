import { z } from 'zod'

import { apiClient } from './client'
import { apiResponseSchema } from './response'

const confidenceBandSchema = z.object({
  high: z.number().int().nonnegative().default(0),
  medium: z.number().int().nonnegative().default(0),
  low: z.number().int().nonnegative().default(0),
})

const dashboardSummaryResultSchema = z.object({
  timezone: z.string().optional(),
  rows: z.object({
    total: z.number().int().nonnegative(),
    inProgress: z.number().int().nonnegative().default(0),
    auto: z.number().int().nonnegative(),
    reviewed: z.number().int().nonnegative(),
    pending: z.number().int().nonnegative(),
  }),
  /** 칸(갈래) 단위 집계. 행 × 갈래 3칸 기준이고 pending은 검토 대기 목록의 카드 수와 같음. 옛 jev에는 없음 */
  cells: z
    .object({
      total: z.number().int().nonnegative(),
      inProgress: z.number().int().nonnegative().default(0),
      auto: z.number().int().nonnegative(),
      reviewed: z.number().int().nonnegative(),
      pending: z.number().int().nonnegative(),
      held: z.number().int().nonnegative().default(0),
    })
    .optional(),
  pendingByBranch: z.object({
    clientProject: z.number().int().nonnegative().default(0),
    tech: z.number().int().nonnegative().default(0),
    role: z.number().int().nonnegative().default(0),
  }),
  confidenceBands: confidenceBandSchema,
  confidenceByBranch: z
    .object({
      clientProject: confidenceBandSchema,
      tech: confidenceBandSchema,
      role: confidenceBandSchema,
    })
    .optional(),
  oldestWaitingDays: z.number().int().nonnegative().nullable(),
  oldestWaitingDaysByBranch: z
    .object({
      clientProject: z.number().int().nonnegative().nullable(),
      tech: z.number().int().nonnegative().nullable(),
      role: z.number().int().nonnegative().nullable(),
    })
    .optional(),
  dailyApprovals: z.array(
    z.object({
      date: z.string(),
      approved: z.number().int().nonnegative(),
    }),
  ),
  repeatedNotations: z.array(
    z.object({
      branch: z.string(),
      text: z.string(),
      count: z.number().int().nonnegative(),
    }),
  ),
})

const dashboardSummarySchema = apiResponseSchema(dashboardSummaryResultSchema)

export type DashboardSummary = z.infer<typeof dashboardSummaryResultSchema>

const changeResultItemSchema = z.object({
  id: z.string(),
  name: z.string().nullable().optional(),
})

const changeItemSchema = z.object({
  id: z.string(),
  at: z.string().nullable().optional(),
  branch: z.string(),
  source: z.string(),
  action: z.string(),
  target: z.string().nullable().optional(),
  results: z.array(changeResultItemSchema).default([]),
  actor: z.string().nullable().optional(),
  actorName: z.string().nullable().optional(),
  rowId: z.string().nullable().optional(),
  personId: z.string().nullable().optional(),
  personName: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
  cursor: z.string().nullable().optional(),
})

const changesListSchema = apiResponseSchema(
  z.object({
    changes: z.array(changeItemSchema),
    nextBefore: z.string().nullable().optional(),
  }),
)

export type ChangeItem = z.infer<typeof changeItemSchema>
export type ChangesList = z.infer<typeof changesListSchema>['result']

const REQUEST_TIMEOUT_MS = 15_000

/** jeve-server GET /api/v1/admin/dashboard/summary (ADMIN) */
export async function getDashboardSummary(top = 10, signal?: AbortSignal) {
  const { data } = await apiClient.get<unknown>('/admin/dashboard/summary', {
    params: { top },
    signal,
    timeout: REQUEST_TIMEOUT_MS,
  })
  return dashboardSummarySchema.parse(data).result
}

export interface ChangesListParams {
  /** 1~200 */
  limit?: number
  /** 다음 페이지 커서 */
  before?: string
}

/** jeve-server GET /api/v1/admin/changes (ADMIN) */
export async function getChanges(
  { limit = 100, before }: ChangesListParams = {},
  signal?: AbortSignal,
) {
  const { data } = await apiClient.get<unknown>('/admin/changes', {
    params: { limit, before: before || undefined },
    signal,
    timeout: REQUEST_TIMEOUT_MS,
  })
  return changesListSchema.parse(data).result
}
