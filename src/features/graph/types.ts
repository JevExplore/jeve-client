import { z } from 'zod'

/**
 * 인재 그래프 (12/01 ERD · Neo4j 노드 · 관계 기준)
 * 사람 -PARTICIPATED_IN→ 프로젝트 (-IN_PROGRAM→ 사업, -FOR_CLIENT→ 고객사, -IN_DOMAIN→ 도메인),
 * 사람 -PRE_HIRE_SERVED→ 고객사, 사람 -HAS_SKILL→ 기술, 사람 -WORKED_WITH- 사람
 */
export const nodeKindSchema = z.enum(['person', 'project', 'program', 'client', 'domain', 'skill'])
export type NodeKind = z.infer<typeof nodeKindSchema>

export const graphNodeSchema = z.object({
  id: z.string(),
  kind: nodeKindSchema,
  name: z.string(),
  /** 사번 · 프로젝트 코드 · 사업 코드 · 고객사 코드 · 도메인 코드 · 기술 코드 */
  code: z.string().optional(),
  /** 카드 둘째 줄 (예: 시니어 · 31년, 2022.01 – 2022.12, 제조 대내) */
  caption: z.string().optional(),
})
export type GraphNode = z.infer<typeof graphNodeSchema>

export const relationTypeSchema = z.enum([
  'PARTICIPATED_IN',
  'PRE_HIRE_SERVED',
  'IN_PROGRAM',
  'FOR_CLIENT',
  'IN_DOMAIN',
  'HAS_SKILL',
  'WORKED_WITH',
])
export type RelationType = z.infer<typeof relationTypeSchema>

export const graphEdgeSchema = z.object({
  id: z.string(),
  type: relationTypeSchema,
  source: z.string(),
  target: z.string(),
  /** 참여 역할 (PARTICIPATED_IN · PRE_HIRE_SERVED만) */
  role: z.string().optional(),
})
export type GraphEdge = z.infer<typeof graphEdgeSchema>

export const subgraphSchema = z.object({
  nodes: z.array(graphNodeSchema),
  edges: z.array(graphEdgeSchema),
})
export type Subgraph = z.infer<typeof subgraphSchema>

/** 검색 기준 — 실제 협업(같은 프로젝트) · 같은 사업(master.program) */
export const criteriaSchema = z.enum(['collab', 'program'])
export type Criteria = z.infer<typeof criteriaSchema>

export const roleSchema = z.enum(['PM', 'PL', '개발자', 'AA', 'BA', '컨설턴트'])
export type Role = z.infer<typeof roleSchema>

/** 연차 — 전문가는 연차와 따로 붙는 등급이라 '시니어 (전문가)'처럼 함께 보임 */
export const levelSchema = z.enum(['주니어', '미들', '시니어', '전문가'])
export type Level = z.infer<typeof levelSchema>

/** 결과 인물 한 명 (아래 카드 · 말풍선) */
export const personSchema = z.object({
  /** 그래프의 person 노드 id와 같음 */
  id: z.string(),
  name: z.string(),
  level: levelSchema.exclude(['전문가']),
  expert: z.boolean(),
  years: z.number().int().nonnegative(),
  /** 기술 등급 (예: Master). 없으면 비움 */
  grade: z.string().optional(),
  /** 이 사업에서 맡은 역할 */
  roles: z.array(roleSchema).min(1),
  /** 역할을 맡은 단계 (예: 1·2·3차) */
  phases: z.string(),
  skills: z.array(z.string()),
  projectCount: z.number().int().nonnegative(),
  colleagueCount: z.number().int().nonnegative(),
})
export type Person = z.infer<typeof personSchema>

/** 연월 (YYYY.MM) — 기간 필터 */
export const yearMonthSchema = z
  .string()
  .trim()
  .regex(/^\d{4}\.(0[1-9]|1[0-2])$/, 'YYYY.MM 형식으로 입력해 주세요.')

export const periodSchema = z.object({ from: yearMonthSchema, to: yearMonthSchema })
export type Period = z.infer<typeof periodSchema>

/** 검색에 쓴 조건 — 제목 아래 검색 기준 · 기간 필터 처음 값 */
export const searchConditionSchema = z.object({
  criteria: criteriaSchema,
  period: periodSchema,
})
export type SearchCondition = z.infer<typeof searchConditionSchema>

/** 필터 섹션 — 역할(참여 선) · 기술 · 프로젝트 · 사업 · 고객사(노드) */
export type FilterFacet = 'role' | 'skill' | 'project' | 'business' | 'client'

/**
 * 결과 화면 필터 — 처음엔 다 켜져 있고 끈 값만 기억함 (펼쳐서 새로 생긴 값은 켜진 채로 들어옴)
 * off: 섹션마다 끈 값 (역할은 역할 이름, 나머지는 노드 id)
 */
export interface GraphFilter {
  off: Record<FilterFacet, string[]>
  period: Period
}

/** 다시 묻기 범위 — 결과 인물 안에서 좁히기(result) · 그래프 전체에서 찾기(all) */
export const queryScopeSchema = z.enum(['result', 'all'])
export type QueryScope = z.infer<typeof queryScopeSchema>

/** 결과 그래프에서 다시 묻기 (관계 질의) 의 답 */
export const queryResultSchema = z.object({
  question: z.string(),
  scope: queryScopeSchema,
  /** 답에 든 사람과 그 까닭 (예: 이성진 — React 보유) · 처음 검색 결과에 든 사람인지 */
  items: z.array(z.object({ id: z.string(), label: z.string(), inResult: z.boolean() })),
  /** 답을 보여 주는 노드 · 선 (강조할 것) */
  graph: subgraphSchema,
})
export type QueryResult = z.infer<typeof queryResultSchema>

/** 검색 결과 — API가 나오면 응답을 이 스키마로 검사 */
export const searchResultSchema = z.object({
  /** 결과를 묶은 사업 (master.program, 예: KEPLA · B0012) */
  program: z.object({ name: z.string(), code: z.string() }),
  client: z.string(),
  /** 검색에 쓴 조건 */
  condition: searchConditionSchema,
  people: z.array(personSchema),
  /** 질의에 맞은 경로 (처음 보이는 그래프 · 강조) */
  graph: subgraphSchema,
})
export type SearchResult = z.infer<typeof searchResultSchema>

/** 인물 상세의 프로젝트 이력 한 줄 */
export const projectHistorySchema = z.object({
  /** 그래프의 project 노드 id와 같음 */
  id: z.string(),
  code: z.string(),
  name: z.string(),
  /** 사업 안의 단계 (예: 3차). 단계가 없는 프로젝트는 비움 */
  phase: z.string().optional(),
  period: z.object({ from: yearMonthSchema, to: yearMonthSchema }),
  role: z.string(),
  /** 그 프로젝트에서 쓴 기술 */
  skills: z.array(z.string()),
  /** 원천 이력에 적힌 이름 (정규화 전) */
  sourceName: z.string(),
})
export type ProjectHistory = z.infer<typeof projectHistorySchema>

/** 인물 상세 (Figma Person Detail Modal 96:31) */
export const personDetailSchema = z.object({
  id: z.string(),
  name: z.string(),
  employeeNo: z.string(),
  team: z.string(),
  /** 직무 (예: PM) */
  job: z.string(),
  /** 직무등급 (예: Master). 없으면 비움 */
  grade: z.string().optional(),
  years: z.number().int().nonnegative(),
  joined: yearMonthSchema,
  joinType: z.enum(['신입', '경력']),
  clients: z.array(z.string()),
  certificates: z.array(z.string()),
  skills: z.array(z.string()),
  /** 검색한 사업에서 한 프로젝트 (최근 순) */
  businessProjects: z.array(projectHistorySchema),
  /** 전체 프로젝트 이력 (최근 순) */
  history: z.array(projectHistorySchema),
})
export type PersonDetail = z.infer<typeof personDetailSchema>
