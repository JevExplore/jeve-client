import { z } from 'zod'

import type { QuestionRecord } from '@/features/history/types'

import { apiClient } from './client'
import { apiResponseSchema } from './response'

const questionHistoryItemSchema = z.object({
  historyId: z.string(),
  title: z.string(),
  question: z.string(),
  pinned: z.boolean(),
  resultCount: z.number().int().nonnegative().nullish(),
  askedAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
})

const questionHistoryListSchema = apiResponseSchema(
  z.object({
    histories: z.array(questionHistoryItemSchema),
  }),
)

const questionHistorySingleSchema = apiResponseSchema(questionHistoryItemSchema)

export type QuestionHistoryItem = z.infer<typeof questionHistoryItemSchema>

export interface QuestionHistoryUpdateParams {
  title?: string
  pinned?: boolean
}

const REQUEST_TIMEOUT_MS = 15_000

export function toQuestionRecord(item: QuestionHistoryItem): QuestionRecord {
  return {
    id: item.historyId,
    title: item.title,
    question: item.question,
    pinned: item.pinned,
    resultCount: item.resultCount ?? undefined,
    askedAt: item.askedAt,
    updatedAt: item.updatedAt,
  }
}

/** jeve-server GET /api/v1/search/histories */
export async function getQuestionHistories(signal?: AbortSignal): Promise<QuestionRecord[]> {
  const { data } = await apiClient.get<unknown>('/search/histories', {
    signal,
    timeout: REQUEST_TIMEOUT_MS,
  })
  return questionHistoryListSchema.parse(data).result.histories.map(toQuestionRecord)
}

/** jeve-server PATCH /api/v1/search/histories/{historyId} */
export async function updateQuestionHistory(
  historyId: string,
  body: QuestionHistoryUpdateParams,
): Promise<QuestionRecord> {
  const { data } = await apiClient.patch<unknown>(
    `/search/histories/${encodeURIComponent(historyId)}`,
    body,
    { timeout: REQUEST_TIMEOUT_MS },
  )
  return toQuestionRecord(questionHistorySingleSchema.parse(data).result)
}

/** jeve-server DELETE /api/v1/search/histories/{historyId} */
export async function deleteQuestionHistory(historyId: string): Promise<void> {
  await apiClient.delete(`/search/histories/${encodeURIComponent(historyId)}`, {
    timeout: REQUEST_TIMEOUT_MS,
  })
}
