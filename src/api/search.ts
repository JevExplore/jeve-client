import { z } from 'zod'

import {
  graphEdgeSchema,
  graphNodeSchema,
  searchResultSchema,
  type Criteria,
  type Person,
  type Role,
  type SearchResult,
} from '@/features/graph/types'

import { apiClient } from './client'
import { apiResponseSchema } from './response'

/** 서버가 검색 에이전트를 최대 65초 기다리므로 프론트는 그보다 길게 설정 */
export const SEARCH_TIMEOUT_MS = 75_000

const notFoundSpanSchema = z.object({
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
})

export const notFoundItemSchema = z.object({
  field: z.string(),
  text: z.string(),
  spans: z.array(notFoundSpanSchema).optional().default([]),
})
export type NotFoundItem = z.infer<typeof notFoundItemSchema>

const searchShapeSchema = z
  .object({
    type: z.string(),
  })
  .catchall(z.unknown())

const searchRefSchema = z.object({
  code: z.string(),
  name: z.string(),
})

const searchContextSchema = z
  .object({
    program: searchRefSchema.nullish(),
    client: searchRefSchema.nullish(),
    criteria: z.enum(['collab', 'program']).nullish(),
    period: z
      .object({
        from: z.string(),
        to: z.string(),
      })
      .nullish(),
  })
  .catchall(z.unknown())

export const searchReadySchema = z.object({
  status: z.literal('ready'),
  sessionId: z.string(),
  notes: z.array(z.string()).nullish(),
  shape: searchShapeSchema.nullish(),
  total: z.number().int().nonnegative().nullish(),
  rows: z.array(z.record(z.string(), z.unknown())).nullish(),
  columns: z.array(z.string()).nullish(),
  context: searchContextSchema.nullish(),
  people: z.array(z.record(z.string(), z.unknown())).nullish(),
  evidence: z
    .object({
      nodes: z.array(z.unknown()).optional(),
      edges: z.array(z.unknown()).optional(),
      paths: z.record(z.string(), z.array(z.string())).optional(),
    })
    .nullish(),
  followUps: z.array(z.string()).nullish(),
  historyId: z.string().nullish(),
})
export type SearchReadyResponse = z.infer<typeof searchReadySchema>

export const searchEndSchema = z.object({
  status: z.literal('end'),
  guide: z.string().nullish(),
  notFound: z.array(notFoundItemSchema).nullish(),
})
export type SearchEndResponse = z.infer<typeof searchEndSchema>

export const searchApiResponseSchema = z.discriminatedUnion('status', [
  searchReadySchema,
  searchEndSchema,
])
export type SearchApiResponse = z.infer<typeof searchApiResponseSchema>

const searchEnvelopeSchema = apiResponseSchema(searchApiResponseSchema)
const searchReadyEnvelopeSchema = apiResponseSchema(searchReadySchema)

export interface SearchQuestionParams {
  question: string
  previousSessionId?: string | null
}

/** jeve-server POST /api/v1/search/questions */
export async function sendSearchQuestion(
  body: SearchQuestionParams,
  signal?: AbortSignal,
): Promise<SearchApiResponse> {
  const { data } = await apiClient.post<unknown>(
    '/search/questions',
    {
      question: body.question,
      previousSessionId: body.previousSessionId ?? null,
    },
    { signal, timeout: SEARCH_TIMEOUT_MS },
  )
  return searchEnvelopeSchema.parse(data).result
}

/** jeve-server GET /api/v1/search/histories/{historyId}/result */
export async function reopenSearchHistory(
  historyId: string,
  signal?: AbortSignal,
): Promise<SearchReadyResponse> {
  const { data } = await apiClient.get<unknown>(
    `/search/histories/${encodeURIComponent(historyId)}/result`,
    { signal, timeout: SEARCH_TIMEOUT_MS },
  )
  return searchReadyEnvelopeSchema.parse(data).result
}

export interface HighlightSegment {
  text: string
  highlighted: boolean
  field?: string
}

/**
 * end.notFound[].spans는 원문 질문의 유니코드 코드 포인트 기준 [start, end).
 * UTF-16 code unit 인덱스(string.slice)가 아닌 Array.from(question) 기준으로 잘라 강조 구간을 만든다.
 */
export function buildNotFoundSegments(
  question: string,
  notFound: readonly NotFoundItem[],
): HighlightSegment[] {
  const chars = Array.from(question)
  if (chars.length === 0) return []

  const ranges: Array<{ start: number; end: number; field: string }> = []
  for (const item of notFound) {
    for (const span of item.spans ?? []) {
      const start = Math.max(0, Math.min(span.start, chars.length))
      const end = Math.max(start, Math.min(span.end, chars.length))
      if (end > start) {
        ranges.push({ start, end, field: item.field })
      }
    }
  }
  if (ranges.length === 0) {
    return [{ text: question, highlighted: false }]
  }

  ranges.sort((a, b) => a.start - b.start || a.end - b.end)
  const merged: Array<{ start: number; end: number; field: string }> = []
  for (const r of ranges) {
    const prev = merged.at(-1)
    if (!prev || r.start >= prev.end) {
      merged.push({ ...r })
    } else if (r.end > prev.end) {
      prev.end = r.end
    }
  }

  const segments: HighlightSegment[] = []
  let cursor = 0
  for (const range of merged) {
    if (range.start > cursor) {
      segments.push({ text: chars.slice(cursor, range.start).join(''), highlighted: false })
    }
    segments.push({
      text: chars.slice(range.start, range.end).join(''),
      highlighted: true,
      field: range.field,
    })
    cursor = range.end
  }
  if (cursor < chars.length) {
    segments.push({ text: chars.slice(cursor).join(''), highlighted: false })
  }
  return segments
}

const KNOWN_ROLES = new Set<Role>(['PM', 'PL', '개발자', 'AA', 'BA', '컨설턴트'])

function toLevel(years: number): Person['level'] {
  if (years >= 10) return '시니어'
  if (years >= 5) return '미들'
  return '주니어'
}

function toDotYearMonth(ym: string | null | undefined, fallback: string): string {
  if (!ym) return fallback
  const normalized = ym.replace('-', '.')
  return /^\d{4}\.(0[1-9]|1[0-2])$/.test(normalized) ? normalized : fallback
}

/**
 * jeve-graphdb#77 배포 이후 evidence(nodes·edges)와 people이 채워져 오면
 * 기존 그래프 탐색 화면(SearchResultView)용 SearchResult로 변환한다.
 * 아직 evidence가 없거나 형식이 맞지 않으면 null을 반환해 목록/표 화면으로 폴백한다.
 */
export function tryConvertToGraphSearchResult(response: SearchReadyResponse): SearchResult | null {
  if (!response.evidence?.nodes?.length) return null

  const nodesResult = z.array(graphNodeSchema).safeParse(response.evidence.nodes)
  const edgesResult = z.array(graphEdgeSchema).safeParse(response.evidence.edges ?? [])
  if (!nodesResult.success || !edgesResult.success) return null

  const rawPeople = response.people ?? []
  const people: Person[] = []
  for (const item of rawPeople) {
    const id =
      typeof item.personId === 'string'
        ? item.personId
        : typeof item.id === 'string'
          ? item.id
          : null
    const name =
      typeof item.name === 'string'
        ? item.name
        : typeof item.personName === 'string'
          ? item.personName
          : null
    if (!id || !name) continue
    const years =
      typeof item.years === 'number' && Number.isFinite(item.years)
        ? Math.max(0, Math.trunc(item.years))
        : 0
    const rawRoles = Array.isArray(item.roles)
      ? item.roles.filter((r): r is string => typeof r === 'string')
      : []
    const matchedRoles = rawRoles.filter((r): r is Role => KNOWN_ROLES.has(r as Role))
    const roles: Role[] = matchedRoles.length > 0 ? matchedRoles : ['개발자']
    const phasesList = Array.isArray(item.phases)
      ? item.phases.filter((p): p is string => typeof p === 'string')
      : []
    const skills = Array.isArray(item.skills)
      ? item.skills.filter((s): s is string => typeof s === 'string')
      : []
    const projectCount =
      typeof item.projectCount === 'number' && Number.isFinite(item.projectCount)
        ? Math.max(0, Math.trunc(item.projectCount))
        : 0
    const colleagueCount =
      typeof item.colleagueCount === 'number' && Number.isFinite(item.colleagueCount)
        ? Math.max(0, Math.trunc(item.colleagueCount))
        : 0

    people.push({
      id,
      name,
      level: toLevel(years),
      expert: years >= 15,
      years,
      roles,
      phases: phasesList.join('·'),
      skills,
      projectCount,
      colleagueCount,
    })
  }

  const criteria: Criteria = response.context?.criteria ?? 'program'
  const candidate = {
    program: {
      name: response.context?.program?.name ?? '전체 사업',
      code: response.context?.program?.code ?? '-',
    },
    client: response.context?.client?.name ?? '전체 고객사',
    condition: {
      criteria,
      period: {
        from: toDotYearMonth(response.context?.period?.from, '2020.01'),
        to: toDotYearMonth(response.context?.period?.to, '2026.12'),
      },
    },
    people,
    graph: {
      nodes: nodesResult.data,
      edges: edgesResult.data,
    },
  }
  const parsed = searchResultSchema.safeParse(candidate)
  return parsed.success ? parsed.data : null
}
