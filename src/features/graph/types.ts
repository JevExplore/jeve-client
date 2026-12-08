import { z } from 'zod'

import { periodSchema, subgraphSchema, type GraphEdge } from '@/api/graph-schemas'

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
  /**
   * 서버가 센 결과 인물 전체 수 (find · top_n의 total). people은 근거 그래프에 든 사람만이라 더 적을 수 있음
   * (그래프가 잘리거나 rows가 100명에서 끊길 때). 모르면 null
   */
  total: z.number().int().nonnegative().nullable().default(null),
  /** 질의에 맞은 경로 (처음 보이는 그래프 · 강조) */
  graph: subgraphSchema,
})
export type SearchResult = z.infer<typeof searchResultSchema>
