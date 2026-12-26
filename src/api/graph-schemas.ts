import { z } from 'zod'

/**
 * 인재 그래프 API 응답 스키마 — jeve-graphdb#77 규격 (Spring을 거친 camelCase)
 * api 레이어와 features/graph가 공유하는 와이어 계약만 두고, 화면 전용 상태·필터 타입은 features/graph/types.ts에 둔다.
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

export const subgraphSchema = z.object({
  nodes: z.array(graphNodeSchema),
  edges: z.array(graphEdgeSchema),
})
export type Subgraph = z.infer<typeof subgraphSchema>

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

/** 자격증 한 건 (RDS final.person_profile.certifications) */
export const certificationItemSchema = z.object({
  name: z.string(),
  issuer: z.string().nullable().optional(),
  acquiredDate: z.string().nullable().optional(),
})
export type CertificationItem = z.infer<typeof certificationItemSchema>

export const primaryDomainSchema = z.object({
  name: z.string().trim().min(1),
  projectCount: z.number().int().positive(),
})

/** 인물 상세 (Figma Person Detail Modal 96:31 + RDS final.person_profile) */
export const personDetailSchema = z.object({
  id: z.string(),
  name: z.string(),
  employeeNo: z.string().optional(),
  team: z.string().optional(),
  /** 지금 하는 일 ("2027-03까지 투입 예정"). null이면 투입 중이 아니고, 없으면 아직 모름 */
  busy: z.string().nullish(),
  /** 다음 일이 시작하는 달 ("2027-01") */
  nextStart: z.string().nullish(),
  /** 지금 하는 프로젝트 이름 (최근 순) */
  currentProjects: z.array(z.string()).default([]),
  /** 직무 (예: PM) */
  job: z.string().optional(),
  /** 직무등급 (예: Master). 없으면 비움 */
  grade: z.string().optional(),
  years: z.number().int().nonnegative().nullable(),
  joined: yearMonthSchema.optional(),
  profileAvailable: z.boolean().optional(),
  joinType: z.enum(['신입', '경력']).optional(),
  /** 경력기산일 (YYYY-MM-DD) */
  startYear: z.string().nullable().optional(),
  /** 입사일 (YYYY-MM-DD) */
  axStartYear: z.string().nullable().optional(),
  /** 자동으로 만든 프로필 요약 */
  summary: z.string().nullable().optional(),
  /** rule이면 AI 없이 이력을 세서 만든 요약 */
  summarySource: z.enum(['ai', 'rule']).nullable().optional(),
  summaryGeneratedAt: z.string().nullable().optional(),
  clients: z.array(z.string()),
  certificates: z.array(z.string()).default([]),
  certifications: z.array(certificationItemSchema).default([]),
  expertActivities: z.string().nullable().default(null),
  awards: z.array(z.string()).default([]),
  skills: z.array(z.string()),
  topUsedSkills: z.array(z.string()).default([]),
  primaryDomain: primaryDomainSchema.nullable().default(null),
  /** 검색한 사업에서 한 프로젝트 (최근 순) */
  businessProjects: z.array(projectHistorySchema),
  /** 전체 프로젝트 이력 (최근 순) */
  history: z.array(projectHistorySchema),
})
export type PersonDetail = z.infer<typeof personDetailSchema>
