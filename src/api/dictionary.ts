import { z } from 'zod'

import { apiClient } from './client'
import { apiResponseSchema } from './response'

export const dictionaryTypeSchema = z.enum(['client', 'tech', 'role'])

export type DictionaryType = z.infer<typeof dictionaryTypeSchema>

const dictionaryEntrySchema = z.object({
  type: dictionaryTypeSchema,
  code: z.string(),
  name: z.string(),
  category: z.string(),
  aliases: z.array(z.string()),
})

const dictionaryListSchema = apiResponseSchema(
  z.object({
    version: z.string().nullable(),
    entries: z.array(dictionaryEntrySchema),
    total: z.number().int().nonnegative(),
    counts: z.record(z.string(), z.number().int().nonnegative()),
    page: z.number().int().nonnegative(),
    size: z.number().int().positive(),
  }),
)

const dictionaryAliasChangeSchema = apiResponseSchema(
  z.object({
    ruleId: z.string(),
    revision: z.number().int().positive(),
    type: dictionaryTypeSchema,
    code: z.string(),
    alias: z.string(),
    aliasKey: z.string(),
    status: z.string(),
    catalogRevision: z.number().int().nonnegative(),
    dictionaryVersion: z.string().nullable(),
    refreshJobId: z.string(),
    affectedCount: z.number().int().nonnegative(),
  }),
)

export type DictionaryList = z.infer<typeof dictionaryListSchema>['result']
export type DictionaryAliasChange = z.infer<typeof dictionaryAliasChangeSchema>['result']

const REQUEST_TIMEOUT_MS = 15_000

export interface DictionaryListParams {
  type?: DictionaryType
  /** 코드 · 이름 · 별칭 포함 (100자까지) */
  query: string
  /** 0부터 */
  page: number
  /** 1~200 */
  size: number
}

export interface DictionaryAliasMutationParams {
  type: DictionaryType
  code: string
  alias: string
}

/** jeve-server GET /api/v1/admin/dictionary (ADMIN) */
export async function getDictionary(
  { type, query, page, size }: DictionaryListParams,
  signal?: AbortSignal,
) {
  const { data } = await apiClient.get<unknown>('/admin/dictionary', {
    params: { type, query: query || undefined, page, size },
    signal,
    timeout: REQUEST_TIMEOUT_MS,
  })
  return dictionaryListSchema.parse(data).result
}

/** jeve-server POST /api/v1/admin/dictionary/aliases (ADMIN) */
export async function addDictionaryAlias(body: DictionaryAliasMutationParams) {
  const { data } = await apiClient.post<unknown>('/admin/dictionary/aliases', body, {
    timeout: REQUEST_TIMEOUT_MS,
  })
  return dictionaryAliasChangeSchema.parse(data).result
}

/** jeve-server PATCH /api/v1/admin/dictionary/aliases/deactivate (ADMIN) */
export async function deactivateDictionaryAlias(body: DictionaryAliasMutationParams) {
  const { data } = await apiClient.patch<unknown>('/admin/dictionary/aliases/deactivate', body, {
    timeout: REQUEST_TIMEOUT_MS,
  })
  return dictionaryAliasChangeSchema.parse(data).result
}
