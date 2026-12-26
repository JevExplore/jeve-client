import { z } from 'zod'

import { apiClient } from './client'
import {
  certificationItemSchema,
  graphEdgeSchema,
  graphNodeSchema,
  personDetailSchema,
  primaryDomainSchema,
  queryResultSchema,
  queryScopeSchema,
  subgraphSchema,
  type PersonDetail,
  type QueryResult,
  type Subgraph,
} from './graph-schemas'
import { apiResponseSchema } from './response'
import { SEARCH_TIMEOUT_MS, visibleNotes } from './search'

const neighborsApiSchema = z.object({
  nodes: z.array(graphNodeSchema),
  edges: z.array(graphEdgeSchema),
  total: z.number().int().nonnegative().optional(),
  truncated: z.boolean().optional(),
})
const neighborsEnvelopeSchema = apiResponseSchema(neighborsApiSchema)

const graphQueryApiSchema = z.object({
  scope: queryScopeSchema,
  notes: z.array(z.string()).optional().default([]).transform(visibleNotes),
  items: z.array(
    z.object({
      personId: z.string(),
      label: z.string(),
      inResult: z.boolean(),
      edgeIds: z.array(z.string()).optional().default([]),
    }),
  ),
  evidence: subgraphSchema,
})
const graphQueryEnvelopeSchema = apiResponseSchema(graphQueryApiSchema)

const projectPeriodApiSchema = z.object({
  from: z.string().nullable(),
  to: z.string().nullable(),
})

const projectItemApiSchema = z.object({
  code: z.string().nullable(),
  inHouse: z.boolean().optional(),
  name: z.string(),
  phase: z.string().nullable().optional(),
  period: projectPeriodApiSchema.nullable().optional(),
  role: z.string().optional().default(''),
  skills: z.array(z.string()).optional().default([]),
  sourceName: z.string().nullable().optional(),
})

const certificationApiSchema = z.union([
  z.string().transform((name) => ({ name, issuer: null, acquiredDate: null })),
  certificationItemSchema,
])

function optionalProfileItems<T>(schema: z.ZodType<T>) {
  return z
    .array(z.unknown())
    .transform((items) =>
      items.flatMap((item) => {
        const parsed = schema.safeParse(item)
        return parsed.success ? [parsed.data] : []
      }),
    )
    .catch([])
}

const personProjectsApiSchema = z.object({
  personId: z.string(),
  personName: z.string().nullable().optional(),
  profileAvailable: z.boolean().optional().catch(false),
  careerYears: z.number().int().nonnegative().nullable().optional().catch(null),
  currentTeam: z.string().trim().min(1).nullish().catch(null),
  /** 지금 하는 일 ("2027-03까지 투입 예정"). null이면 투입 중이 아니고, 칸이 없으면 아직 모름 */
  busy: z.string().min(1).nullish().catch(undefined),
  /** 다음 일이 시작하는 달 ("2027-01") */
  nextStart: z.string().nullish().catch(null),
  currentProjects: optionalProfileItems(z.string().trim().min(1)),
  topUsedSkills: optionalProfileItems(z.string().trim().min(1)),
  primaryDomain: primaryDomainSchema.nullish().catch(null),
  startYear: z.string().nullable().optional().catch(null),
  axStartYear: z.string().nullable().optional().catch(null),
  summary: z.string().nullable().optional().catch(null),
  /** 요약을 만든 방법. 배포 전 서버는 안 줌 (그때는 AI 요약뿐) */
  summarySource: z.enum(['ai', 'rule']).nullable().optional().catch(null),
  summaryGeneratedAt: z.string().nullable().optional().catch(null),
  certifications: optionalProfileItems(certificationApiSchema),
  expertActivities: optionalProfileItems(z.string()),
  expertActivitiesRaw: z.string().nullish().catch(undefined),
  awards: optionalProfileItems(z.string()),
  clients: z
    .array(
      z.union([z.string(), z.object({ code: z.string().optional(), name: z.string().nullable() })]),
    )
    .optional()
    .default([]),
  skills: z.array(z.string()).optional().default([]),
  reason: z.string().nullable().optional(),
  programProjects: z.array(projectItemApiSchema).optional().default([]),
  history: z.array(projectItemApiSchema).optional().default([]),
})
const personProjectsEnvelopeSchema = apiResponseSchema(personProjectsApiSchema)

function toProjectHistory(
  item: z.infer<typeof projectItemApiSchema>,
  prefix: string,
  index: number,
) {
  return {
    id: item.code ? `${prefix}-${item.code}-${index}` : `${prefix}-pre-${index}`,
    code: item.code ?? null,
    inHouse: item.inHouse,
    name: item.name,
    phase: item.phase ?? null,
    period: item.period ? { from: item.period.from, to: item.period.to } : null,
    role: item.role ?? '',
    skills: item.skills ?? [],
    sourceName: item.sourceName ?? null,
  }
}

export interface NeighborsResult extends Subgraph {
  total: number
  truncated: boolean
}

/**
 * 한 노드와 바로 이어진 1단계 이웃 조회 — GET /api/v1/graph/nodes/{id}/neighbors
 */
export async function getNeighbors(
  id: string,
  limit = 50,
  signal?: AbortSignal,
): Promise<NeighborsResult> {
  const { data } = await apiClient.get<unknown>(
    `/graph/nodes/${encodeURIComponent(id)}/neighbors`,
    { params: { limit }, signal, timeout: SEARCH_TIMEOUT_MS },
  )
  const { nodes, edges, total, truncated } = neighborsEnvelopeSchema.parse(data).result
  return {
    nodes,
    edges,
    total: total ?? nodes.length,
    truncated: truncated ?? false,
  }
}

/**
 * 결과 그래프에서 다시 묻기 (관계 질의) — POST /api/v1/graph/query
 */
export async function queryGraph(
  sessionId: string,
  question: string,
  resultPeople: string[],
  excluded: string[],
  signal?: AbortSignal,
): Promise<QueryResult> {
  const { data } = await apiClient.post<unknown>(
    '/graph/query',
    { sessionId, question, resultPeople, excluded },
    { signal, timeout: SEARCH_TIMEOUT_MS },
  )
  const parsed = graphQueryEnvelopeSchema.parse(data).result
  return queryResultSchema.parse({
    question,
    scope: parsed.scope,
    notes: parsed.notes,
    items: parsed.items.map((item) => ({
      id: item.personId,
      label: item.label,
      inResult: item.inResult,
    })),
    graph: parsed.evidence,
  })
}

const similarPersonSchema = z.object({
  personId: z.string(),
  name: z.string(),
  /** 지금 검색 결과에도 있는 사람 */
  inResult: z.boolean(),
  /** 지금 하는 일 ("2027-03까지 투입 예정") */
  busy: z.string().nullish(),
  /** 겹치는 경험. kind는 role · tech · client · domain */
  overlap: z.array(z.object({ kind: z.string(), names: z.array(z.string()) })),
})
export type SimilarPerson = z.infer<typeof similarPersonSchema>
const similarPeopleEnvelopeSchema = apiResponseSchema(
  z.object({ people: z.array(similarPersonSchema) }),
)

/** 서버가 한 번에 받는 결과 인물 수 */
const RESULT_PEOPLE_MAX = 500

/** 경력이 비슷한 사람 다섯 명까지, 지금 검색 결과에 있는 사람부터 — POST /api/v1/people/{personId}/similar */
export async function getSimilarPeople(
  id: string,
  resultPeople: readonly string[],
  signal?: AbortSignal,
): Promise<SimilarPerson[]> {
  const { data } = await apiClient.post<unknown>(
    `/people/${encodeURIComponent(id)}/similar`,
    { resultPeople: resultPeople.slice(0, RESULT_PEOPLE_MAX) },
    { signal, timeout: SEARCH_TIMEOUT_MS },
  )
  return similarPeopleEnvelopeSchema.parse(data).result.people
}

const compareCellSchema = z.object({
  /** 겹친 기간을 한 번만 센 개월 수. 이력 없이 보유로만 등록한 기술이면 null */
  months: z.number().nullable(),
  ongoing: z.boolean(),
  /** 마지막 달 ("2026-03"). 지금 하는 중이거나 날짜를 모르면 null */
  last: z.string().nullable(),
  /** 기술 숙련도 (상 · 중 · 하) */
  level: z.string().nullable(),
})
export type CompareCell = z.infer<typeof compareCellSchema>
const comparisonSchema = z.object({
  people: z.array(
    z.object({
      personId: z.string(),
      name: z.string(),
      busy: z.string().nullish(),
      projects: z.number(),
    }),
  ),
  /** 같은 프로젝트에 참여한 적이 있는 두 사람. months는 겹친 개월 수 (다른 때면 0, 모르면 null) */
  together: z.array(
    z.object({
      people: z.array(z.string()),
      months: z.number().nullable(),
      total: z.number(),
      projects: z.array(z.string()),
    }),
  ),
  /** 종류별 표. cells는 people과 같은 순서이고 안 해 본 것은 null */
  kinds: z.array(
    z.object({
      kind: z.string(),
      total: z.number(),
      rows: z.array(z.object({ name: z.string(), cells: z.array(compareCellSchema.nullable()) })),
    }),
  ),
})
export type PeopleComparison = z.infer<typeof comparisonSchema>

/** 고른 사람 2~5명 비교 — POST /api/v1/people/compare */
export async function comparePeople(
  people: readonly string[],
  signal?: AbortSignal,
): Promise<PeopleComparison> {
  const { data } = await apiClient.post<unknown>(
    '/people/compare',
    { people },
    { signal, timeout: SEARCH_TIMEOUT_MS },
  )
  return apiResponseSchema(comparisonSchema).parse(data).result
}

export interface GetPersonDetailOptions {
  businessCode?: string
  /** 결과 카드에서 이미 알고 있는 이름·경력 연수(인사 RDB 연동 전 기본 표기용) */
  person?: { name: string; years: number | null }
}

/**
 * 결과 인물 한 명의 프로젝트 이력 상세 — GET /api/v1/people/{personId}
 * sessionId는 전달하지 않음 — UI가 reason을 사용하지 않으며, 30분 세션 TTL 만료 후에도 인물 상세가 404 없이 열려야 한다.
 */
export async function getPersonDetail(
  id: string,
  options: GetPersonDetailOptions = {},
  signal?: AbortSignal,
): Promise<PersonDetail> {
  const params: Record<string, string> = {}
  if (options.businessCode) params.programCode = options.businessCode

  const { data } = await apiClient.get<unknown>(`/people/${encodeURIComponent(id)}`, {
    params,
    signal,
    timeout: SEARCH_TIMEOUT_MS,
  })
  const parsed = personProjectsEnvelopeSchema.parse(data).result
  const clients = parsed.clients
    .map((client) => (typeof client === 'string' ? client : (client.name ?? client.code ?? '')))
    .filter(Boolean)

  return personDetailSchema.parse({
    id: parsed.personId,
    name: parsed.personName ?? options.person?.name ?? parsed.personId,
    team: parsed.currentTeam ?? undefined,
    busy: parsed.busy,
    nextStart: parsed.nextStart,
    currentProjects: parsed.currentProjects,
    topUsedSkills: parsed.topUsedSkills.slice(0, 5),
    primaryDomain: parsed.primaryDomain ?? null,
    years: parsed.careerYears === undefined ? (options.person?.years ?? null) : parsed.careerYears,
    profileAvailable: parsed.profileAvailable,
    startYear: parsed.startYear ?? null,
    axStartYear: parsed.axStartYear ?? null,
    summary: parsed.summary ?? null,
    summarySource: parsed.summarySource ?? null,
    summaryGeneratedAt: parsed.summaryGeneratedAt ?? null,
    clients,
    certificates: parsed.certifications.map((c) => c.name),
    certifications: parsed.certifications,
    expertActivities:
      parsed.expertActivitiesRaw === undefined
        ? parsed.expertActivities.join('\n') || null
        : parsed.expertActivitiesRaw,
    awards: parsed.awards,
    skills: parsed.skills,
    businessProjects: parsed.programProjects.map((item, i) => toProjectHistory(item, 'prog', i)),
    history: parsed.history.map((item, i) => toProjectHistory(item, 'hist', i)),
  })
}
