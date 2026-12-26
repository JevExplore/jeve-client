import { z } from 'zod'

import { periodSchema, subgraphSchema, type GraphEdge } from '@/api/graph-schemas'
import { rankNoteSchema } from '@/api/search'

export {
  graphEdgeSchema,
  graphNodeSchema,
  nodeKindSchema,
  periodSchema,
  personDetailSchema,
  projectHistorySchema,
  queryResultSchema,
  queryScopeSchema,
  refSchema,
  relationTypeSchema,
  subgraphSchema,
  yearMonthSchema,
  type GraphEdge,
  type GraphNode,
  type GraphNodeOf,
  type NodeKind,
  type Period,
  type PersonDetail,
  type ProjectHistory,
  type QueryResult,
  type QueryScope,
  type Ref,
  type RelationType,
  type Subgraph,
} from '@/api/graph-schemas'

/** 참여 선의 역할 이름 (참여 · 입사 전 참여만, 나머지는 []) */
export const edgeRoles = (edge: GraphEdge): string[] =>
  edge.type === 'PARTICIPATED_IN' || edge.type === 'PRE_HIRE_SERVED'
    ? edge.attrs.roles.map((role) => role.name).filter(Boolean)
    : []

/** 검색 기준 — 실제 협업(같은 프로젝트) · 같은 사업(master.program) */
export const criteriaSchema = z.enum(['collab', 'program'])
export type Criteria = z.infer<typeof criteriaSchema>

/** 역할 이름 (master.role 20종 모두 수용) */
export const roleSchema = z.string().min(1)
export type Role = z.infer<typeof roleSchema>

/** 연차 — 전문가는 연차와 따로 붙는 등급이라 '시니어 (전문가)'처럼 함께 보임 */
export const levelSchema = z.enum(['주니어', '미들', '시니어', '전문가'])
export type Level = z.infer<typeof levelSchema>

/** 결과 인물 한 명 (아래 카드 · 말풍선) */
export const personSchema = z.object({
  /** 그래프의 person 노드 id와 같음 */
  id: z.string(),
  name: z.string(),
  /** RDB 인사 정보 연동 전에는 비어 있을 수 있음 */
  level: levelSchema.exclude(['전문가']).optional(),
  expert: z.boolean().optional(),
  years: z.number().int().nonnegative().nullable(),
  /** 기술 등급 (예: Master). 없으면 비움 */
  grade: z.string().optional(),
  /** 이 사업 또는 근거 이력에서 맡은 역할 */
  roles: z.array(roleSchema),
  /** 역할을 맡은 단계 (예: 1·2·3차). 없으면 빈 문자열 */
  phases: z.string(),
  skills: z.array(z.string()),
  projectCount: z.number().int().nonnegative(),
  colleagueCount: z.number().int().nonnegative(),
  /** 추천 이유 두 개까지 (추천순 · 경험순일 때만) */
  reasons: z.array(z.string()).optional(),
  /** 약한 점 */
  weak: z.string().nullish(),
  /** 지금 하는 일 ("2027-03까지 투입 예정"). null이면 투입 중이 아니고, 없으면 아직 모름 */
  busy: z.string().nullish(),
})
export type Person = z.infer<typeof personSchema>

/** 검색에 쓴 조건 — 제목 아래 검색 기준 · 기간 (질문에 없으면 null) */
export const searchConditionSchema = z.object({
  criteria: criteriaSchema.nullable(),
  period: periodSchema.nullable(),
})
export type SearchCondition = z.infer<typeof searchConditionSchema>

/** 필터 섹션 — 역할(참여 선) · 기술 · 프로젝트 · 사업 · 고객사(노드) */
export type FilterFacet = 'role' | 'skill' | 'project' | 'business' | 'client'

/** 기간 필터 (YYYY-MM). 둘 다 null이면 전체 기간 */
export interface PeriodFilter {
  from: string | null
  to: string | null
}

/**
 * 결과 화면 필터 — 처음엔 다 켜져 있고 끈 값과 기간 범위만 기억함 (펼쳐서 새로 생긴 값은 켜진 채로 들어옴)
 * off: 섹션마다 끈 값 (역할은 역할 이름, 나머지는 노드 id)
 * period: 기간 범위 (선택한 기간과 겹치는 프로젝트 · 사업 · 참여 이력만 표시, 날짜 없는 항목은 유지)
 */
export interface GraphFilter {
  off: Record<FilterFacet, string[]>
  period: PeriodFilter
}

/** 기간 필터 프리셋 — 전체 · 최근 1/3/5년 */
export const periodKeySchema = z.enum(['all', 'y1', 'y3', 'y5'])
export type PeriodKey = z.infer<typeof periodKeySchema>

/** 프리셋 하나의 서버 결과 (#268). 날짜는 YYYY-MM-DD, 전체는 null */
export const periodResultSchema = z.object({
  from: z.string().nullable(),
  to: z.string().nullable(),
  /** 그 기간 전체 결과 수 (rows는 100줄까지라 사람 수보다 클 수 있음). 모르면 null */
  total: z.number().int().nonnegative().nullable(),
  /** 그 기간 결과 인물 id. 그 기간의 추천순 */
  personIds: z.array(z.string()),
  /** 그 기간 안에서 본 추천 이유 (사람 id별) */
  notes: z.record(z.string(), rankNoteSchema).optional(),
  /**
   * personIds가 그 기간 사람 전부인지. 서버가 자르기 전 id를 줬거나 결과가 줄 상한 안이면 true.
   * false면 101번째부터 사람이 빠져 있을 수 있어서 사람으로 거르지 않고 참여 선 기준으로만 거름
   */
  complete: z.boolean(),
})
export type PeriodResult = z.infer<typeof periodResultSchema>

/** 프리셋별 결과. 시간 안에 못 만든 기간은 null (그 기간은 직접 고른 기간처럼 서버에 다시 요청) */
export const periodResultsSchema = z.object({
  all: periodResultSchema,
  y1: periodResultSchema.nullable(),
  y3: periodResultSchema.nullable(),
  y5: periodResultSchema.nullable(),
})
export type PeriodResults = z.infer<typeof periodResultsSchema>

/** 검색 결과 — 실 API ready 응답에서 변환해 그래프 화면에 전달 */
export const searchResultSchema = z.object({
  /** 그래프 내 재질의 · 인물 상세 호출에 쓰는 검색 세션 id */
  sessionId: z.string(),
  /** 결과를 묶은 사업 (master.program, 예: KEPLA · B0012). 사업 조건이 없으면 null */
  program: z.object({ name: z.string(), code: z.string() }).nullable(),
  client: z.string().nullable(),
  /** 검색에 쓴 조건 */
  condition: searchConditionSchema,
  /** 에이전트 해석 가정 · 그래프 절단 안내 */
  notes: z.array(z.string()).default([]),
  people: z.array(personSchema),
  /**
   * 결과에 든 사람 id 전체 — 그래프 카드(people)와 검색 행(rows)을 합친 것.
   * people 요약 변환에 실패한 사람도 목록에는 보이므로, 그래프에서 다시 묻기의 '이 중' 범위는 이걸 씀
   */
  resultPersonIds: z.array(z.string()).optional(),
  /** 사람 답(find · top_n)인지. 표 결과면 질문 기록 요약을 결과 인물 수로 바꾸지 않음 */
  personAnswer: z.boolean().default(false),
  /** 질의에 맞은 경로 (처음 보이는 그래프 · 강조) */
  graph: subgraphSchema,
  /** 기간 필터 프리셋별 서버 결과 (#268). 없으면 null */
  periods: periodResultsSchema.nullish(),
  /**
   * 기간 필터를 못 쓰는 이유 — no_history(참여 조건 없음), asked_period(질문에 기간), not_parameterized(Text2Cypher).
   * periods, periodUnavailable 둘 다 없으면 배포 전 서버라 예전처럼 화면에서 거름
   */
  periodUnavailable: z.string().nullish(),
})
export type SearchResult = z.infer<typeof searchResultSchema>
