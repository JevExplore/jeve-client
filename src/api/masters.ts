import { z } from 'zod'

import { apiClient } from './client'
import { apiResponseSchema } from './response'

/** jeve-server 마스터 종류 (job, skillset은 DB 테이블이 없어서 없음) */
export const masterTypeSchema = z.enum(['client', 'project', 'tech', 'role', 'domain', 'program'])

export type MasterType = z.infer<typeof masterTypeSchema>

const masterEntrySchema = z.object({
  type: masterTypeSchema,
  code: z.string(),
  name: z.string(),
  /** 고객사 = 도메인, 프로젝트 = 고객사 · 계약 기간, 사업 묶음 = 고객사 · 유형, 역할 = 그룹, 기술 = 분류, 도메인 = '' */
  category: z.string(),
  /** 활성 별칭 수. 고객사 · 기술 · 역할만, 나머지는 null */
  aliasCount: z.number().int().nullable(),
})

const masterListSchema = apiResponseSchema(
  z.object({
    entries: z.array(masterEntrySchema),
    /** 검색어와 종류에 맞는 전체 개수 */
    total: z.number().int().nonnegative(),
    /** 검색어에 맞는 종류별 개수 (탭 숫자). 종류 조건과 상관없이 전 종류 */
    counts: z.record(z.string(), z.number().int().nonnegative()),
    page: z.number().int().nonnegative(),
    size: z.number().int().positive(),
  }),
)

export type MasterList = z.infer<typeof masterListSchema>['result']

/** 목록 한 번 조회 제한 시간 */
const LIST_TIMEOUT_MS = 15_000

export interface MasterListParams {
  type: MasterType
  /** 코드 · 이름 · 표시 이름 · 약어 · 한글 이름에 포함 (대소문자 무시, 100자까지) */
  query: string
  /** 0부터 */
  page: number
  /** 1~200 */
  size: number
}

/** jeve-server GET /api/v1/admin/masters (ADMIN, 읽기만). 정렬은 코드 순 */
export async function getMasters(
  { type, query, page, size }: MasterListParams,
  signal?: AbortSignal,
) {
  const { data } = await apiClient.get<unknown>('/admin/masters', {
    params: { type, query: query || undefined, page, size },
    signal,
    // 응답이 멈춰도 로딩이 끝없이 이어지지 않게 (검토 목록 한 페이지와 같은 15초)
    timeout: LIST_TIMEOUT_MS,
  })
  return masterListSchema.parse(data).result
}
