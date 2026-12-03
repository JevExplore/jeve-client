import { z } from 'zod'

/**
 * 인재 그래프 — jeve-graphdb#77 응답 형식 (Spring을 거친 camelCase)
 * 사람 -PARTICIPATED_IN→ 프로젝트 (-IN_PROGRAM→ 사업, -FOR_CLIENT→ 고객사, -IN_DOMAIN→ 도메인),
 * 사람 -PRE_HIRE_SERVED→ 고객사, 사람 -HAS_SKILL→ 기술, 사람 -WORKED_WITH- 사람
 * 노드 id는 코드 (사람 V, 프로젝트 P, 사업 B, 고객사 C, 도메인 D, 기술 S), 선 id는 `{source}-{type}-{target}`
 */
export const nodeKindSchema = z.enum(['person', 'project', 'program', 'client', 'domain', 'skill'])
export type NodeKind = z.infer<typeof nodeKindSchema>

/** 코드에 이름을 붙인 값 (역할 · 기술 · 고객사 · 사업 · 도메인 · 프로젝트). 이름이 누락된 코드는 id로 대체 */
export const refSchema = z
  .object({ id: z.string(), name: z.string().nullable() })
  .transform(({ id, name }) => ({ id, name: name ?? id }))
export type Ref = z.infer<typeof refSchema>

/** 그래프 응답의 연월 (YYYY-MM) */
const graphMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)

const nodeBase = { id: z.string(), name: z.string() }

export const graphNodeSchema = z.discriminatedUnion('kind', [
  z.object({
    ...nodeBase,
    kind: z.literal('person'),
    attrs: z.object({
      /** 첫 경력 시작 · 입사 */
      startYm: graphMonthSchema.nullable(),
      hireYm: graphMonthSchema.nullable(),
      careerYears: z.number().int().nonnegative().nullable(),
      /** 사내 참여 프로젝트 수 + 입사 전 이력 수 · 같이 일한 사람 수 */
      projectCount: z.number().int().nonnegative(),
      colleagueCount: z.number().int().nonnegative(),
      /** 보유 기술 숙련 높은 순 5개 */
      topSkills: z.array(refSchema),
    }),
  }),
  z.object({
    ...nodeBase,
    kind: z.literal('project'),
    attrs: z.object({
      start: graphMonthSchema.nullable(),
      end: graphMonthSchema.nullable(),
      client: refSchema.nullable(),
      domain: refSchema.nullable(),
      /** 소속 사업 · 사업 안 차수 (사업 없으면 null) */
      program: refSchema.nullable(),
      phase: z.number().int().positive().nullable(),
      /** 사내 참여 인원 */
      headcount: z.number().int().nonnegative(),
    }),
  }),
  z.object({
    ...nodeBase,
    kind: z.literal('program'),
    attrs: z.object({
      /** 사업 종류 (단계형, 연도별 운영, 연도별 용역, 대형, 일반) */
      type: z.string().nullable(),
      client: refSchema.nullable(),
      phaseCount: z.number().int().nonnegative(),
      start: graphMonthSchema.nullable(),
      end: graphMonthSchema.nullable(),
    }),
  }),
  z.object({
    ...nodeBase,
    kind: z.literal('client'),
    attrs: z.object({
      displayName: z.string().nullable(),
      abbr: z.string().nullable(),
      domain: refSchema.nullable(),
    }),
  }),
  z.object({ ...nodeBase, kind: z.literal('domain'), attrs: z.object({}) }),
  z.object({
    ...nodeBase,
    kind: z.literal('skill'),
    attrs: z.object({ category: z.string().nullable() }),
  }),
])
export type GraphNode = z.infer<typeof graphNodeSchema>
export type GraphNodeOf<K extends NodeKind> = Extract<GraphNode, { kind: K }>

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

/** 나눠 참여한 구간 */
const periodRangeSchema = z.object({
  start: graphMonthSchema.nullable(),
  end: graphMonthSchema.nullable(),
})

const edgeBase = { id: z.string(), source: z.string(), target: z.string() }

export const graphEdgeSchema = z.discriminatedUnion('type', [
  z.object({
    ...edgeBase,
    type: z.literal('PARTICIPATED_IN'),
    attrs: z.object({
      roles: z.array(refSchema),
      techs: z.array(refSchema),
      /** 참여 기간 · 구간 · 일수 (날짜 없는 이력은 null · [] · null, 대신 durationMonths) */
      start: graphMonthSchema.nullable(),
      end: graphMonthSchema.nullable(),
      periods: z.array(periodRangeSchema),
      days: z.number().int().nonnegative().nullable(),
      durationMonths: z.number().int().nonnegative().nullable(),
      /** 종료일이 기준일 뒤인 예정 이력 */
      planned: z.boolean(),
      /** 같은 프로젝트에서 기간이 겹치게 같이 일한 사람 수 */
      coParticipantCount: z.number().int().nonnegative().nullish(),
    }),
  }),
  z.object({
    ...edgeBase,
    type: z.literal('PRE_HIRE_SERVED'),
    attrs: z.object({
      roles: z.array(refSchema),
      techs: z.array(refSchema),
      periods: z.array(periodRangeSchema),
      days: z.number().int().nonnegative().nullable(),
      domain: refSchema.nullable(),
    }),
  }),
  z.object({
    ...edgeBase,
    type: z.literal('HAS_SKILL'),
    attrs: z.object({
      proficiency: z.string().nullable(),
      projectCount: z.number().int().nonnegative().nullable(),
      /** 프로필에 직접 적은 기술 */
      declared: z.boolean().nullable(),
    }),
  }),
  z.object({
    ...edgeBase,
    type: z.literal('WORKED_WITH'),
    attrs: z.object({
      sharedProjectCount: z.number().int().nonnegative().nullable(),
      sharedProjects: z.array(refSchema),
      overlapDays: z.number().int().nonnegative().nullable(),
    }),
  }),
  z.object({
    ...edgeBase,
    type: z.literal('IN_PROGRAM'),
    attrs: z.object({ phase: z.number().int().positive().nullable() }),
  }),
  z.object({ ...edgeBase, type: z.literal('FOR_CLIENT'), attrs: z.object({}) }),
  z.object({ ...edgeBase, type: z.literal('IN_DOMAIN'), attrs: z.object({}) }),
])
export type GraphEdge = z.infer<typeof graphEdgeSchema>

/** 참여 선의 역할 이름 (참여 · 입사 전 참여만, 나머지는 []) */
export const edgeRoles = (edge: GraphEdge): string[] =>
  edge.type === 'PARTICIPATED_IN' || edge.type === 'PRE_HIRE_SERVED'
    ? edge.attrs.roles.map((role) => role.name).filter(Boolean)
    : []

export const subgraphSchema = z.object({
  nodes: z.array(graphNodeSchema),
  edges: z.array(graphEdgeSchema),
})
export type Subgraph = z.infer<typeof subgraphSchema>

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

/** 연월 (YYYY.MM 또는 YYYY-MM) */
export const yearMonthSchema = z
  .string()
  .trim()
  .regex(/^\d{4}[.-](0[1-9]|1[0-2])$/, 'YYYY.MM 또는 YYYY-MM 형식으로 입력해 주세요.')

export const periodSchema = z.object({
  from: yearMonthSchema.nullable(),
  to: yearMonthSchema.nullable(),
})
export type Period = z.infer<typeof periodSchema>

/** 검색에 쓴 조건 — 제목 아래 검색 기준 · 기간 (질문에 없으면 null) */
export const searchConditionSchema = z.object({
  criteria: criteriaSchema.nullable(),
  period: periodSchema.nullable(),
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
}

/** 다시 묻기 범위 — 결과 인물 안에서 좁히기(result) · 그래프 전체에서 찾기(all) */
export const queryScopeSchema = z.enum(['result', 'all'])
export type QueryScope = z.infer<typeof queryScopeSchema>

/** 결과 그래프에서 다시 묻기 (관계 질의) 의 답 */
export const queryResultSchema = z.object({
  question: z.string(),
  scope: queryScopeSchema,
  notes: z.array(z.string()).default([]),
  /** 답에 든 사람과 그 까닭 (예: 이성진 — React 보유) · 처음 검색 결과에 든 사람인지 */
  items: z.array(z.object({ id: z.string(), label: z.string(), inResult: z.boolean() })),
  /** 답을 보여 주는 노드 · 선 (강조할 것) */
  graph: subgraphSchema,
})
export type QueryResult = z.infer<typeof queryResultSchema>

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
  /** 질의에 맞은 경로 (처음 보이는 그래프 · 강조) */
  graph: subgraphSchema,
})
export type SearchResult = z.infer<typeof searchResultSchema>

/** 인물 상세의 프로젝트 이력 한 줄 */
export const projectHistorySchema = z.object({
  /** React 목록 키 (사내는 project 노드 id, 입사 전은 고유 인덱스 키) */
  id: z.string(),
  /** 사내 프로젝트 코드 (P...). 입사 전 이력은 null */
  code: z.string().nullable(),
  inHouse: z.boolean().optional(),
  name: z.string(),
  /** 사업 안의 단계 (예: 3차). 단계가 없는 프로젝트는 비움 */
  phase: z.string().nullable().optional(),
  period: periodSchema.nullable(),
  role: z.string(),
  /** 그 프로젝트에서 쓴 기술 */
  skills: z.array(z.string()),
  /** 원천 이력에 적힌 이름 (정규화 전). 미적재 시 null */
  sourceName: z.string().nullable(),
})
export type ProjectHistory = z.infer<typeof projectHistorySchema>

/** 인물 상세 (Figma Person Detail Modal 96:31). 인사 RDB 연동 전 필드는 선택 */
export const personDetailSchema = z.object({
  id: z.string(),
  name: z.string(),
  employeeNo: z.string().optional(),
  team: z.string().optional(),
  /** 직무 (예: PM) */
  job: z.string().optional(),
  /** 직무등급 (예: Master). 없으면 비움 */
  grade: z.string().optional(),
  years: z.number().int().nonnegative().nullable(),
  joined: yearMonthSchema.optional(),
  joinType: z.enum(['신입', '경력']).optional(),
  clients: z.array(z.string()),
  certificates: z.array(z.string()).default([]),
  skills: z.array(z.string()),
  /** 검색한 사업에서 한 프로젝트 (최근 순) */
  businessProjects: z.array(projectHistorySchema),
  /** 전체 프로젝트 이력 (최근 순) */
  history: z.array(projectHistorySchema),
})
export type PersonDetail = z.infer<typeof personDetailSchema>
