import { isAxiosError } from 'axios'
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

/** jeve-server GET /api/v1/admin/masters (ADMIN). 정렬은 코드 순 */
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

/** 화면에서 새로 만들 수 있는 종류 (도메인 · 사업 묶음은 거의 안 바뀌어서 아직 없음) */
export const CREATABLE_MASTER_TYPES = ['client', 'project', 'tech', 'role'] as const
export type CreatableMasterType = (typeof CREATABLE_MASTER_TYPES)[number]

/** 마스터 추가 요청. 종류마다 쓰는 칸이 다르고 그 종류에 없는 칸은 서버가 무시함 */
export interface MasterCreateBody {
  type: CreatableMasterType
  /** 고객사는 정식 이름 */
  name: string
  /** client: 화면에 보일 이름 */
  displayName?: string
  /** client 선택 */
  abbr?: string
  /** client · project: 도메인 코드 */
  domainId?: string
  /** project: 고객사 코드 */
  clientId?: string
  /** project: 계약 기간 (YYYY-MM-DD) */
  contractStart?: string
  contractEnd?: string
  /** tech: 분류 */
  category?: string
  /** role: 그룹 */
  roleGroup?: string
  /** role 선택 */
  fullName?: string
  koName?: string
}

const masterCreatedSchema = apiResponseSchema(
  masterEntrySchema.extend({
    /** master.change_log에 남은 기록 */
    changeId: z.string(),
  }),
)

export type MasterCreated = z.infer<typeof masterCreatedSchema>['result']

/** jeve-server POST /api/v1/admin/masters (ADMIN) — 코드는 서버가 종류별 다음 번호로 매김 */
export async function createMaster(body: MasterCreateBody) {
  const { data } = await apiClient.post<unknown>('/admin/masters', body, {
    timeout: LIST_TIMEOUT_MS,
  })
  return masterCreatedSchema.parse(data).result
}

const masterConflictSchema = z.object({
  isSuccess: z.literal(false),
  code: z.literal('MASTER4091'),
  result: z.object({
    type: masterTypeSchema,
    code: z.string(),
    name: z.string(),
    /** name = 이름 칸이 겹침, alias = 별칭 사전에 이미 있음 */
    matchedBy: z.enum(['name', 'alias']),
  }),
})

export type MasterConflict = z.infer<typeof masterConflictSchema>['result']

/** 409 MASTER4091이면 이미 있는 마스터. 아니면 null */
export function getMasterConflict(error: unknown): MasterConflict | null {
  if (!isAxiosError(error)) return null
  const parsed = masterConflictSchema.safeParse(error.response?.data)
  return parsed.success ? parsed.data.result : null
}
