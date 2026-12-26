import { z } from 'zod'

import { rankNoteSchema, visibleNotes, type RankNote, type SearchReadyResponse } from '@/api/search'

import {
  periodKeySchema,
  searchResultSchema,
  subgraphSchema,
  yearMonthSchema,
  type PeriodResult,
  type PeriodResults,
  type SearchResult,
} from '../types'

const rawPersonSchema = z.object({
  personId: z.string(),
  name: z.string(),
  years: z.number().int().nonnegative().nullable().optional().default(null),
  roles: z.array(z.string()).optional().default([]),
  phases: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .default([]),
  skills: z.array(z.string()).optional().default([]),
  projectCount: z.number().int().nonnegative().optional().default(0),
  colleagueCount: z.number().int().nonnegative().optional().default(0),
  busy: z.string().nullish().catch(undefined),
})

/** 줄에 붙은 추천 이유를 사람 id별로. 이유가 없는 줄(이름순 등)은 뺌 */
function rankNotes(rows: readonly Record<string, unknown>[] | null | undefined) {
  const notes: Record<string, RankNote> = {}
  for (const row of rows ?? []) {
    const note = rankNoteSchema.safeParse(row)
    if (typeof row.personId === 'string' && note.success) notes[row.personId] = note.data
  }
  return notes
}

function formatPhases(phases: string[] | string): string {
  if (typeof phases === 'string') return phases
  if (phases.length === 0) return ''
  return phases.join('·')
}

function parseOptionalYearMonth(value: string | null | undefined): string | null {
  if (!value) return null
  const parsed = yearMonthSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

type RawPeriod = NonNullable<SearchReadyResponse['periods']>['all']

/** 기간 결과 행의 사람 id (find · top_n · 사람 표). 행 모양은 위 rows와 같음 */
function periodResult(period: RawPeriod | null | undefined, table: boolean): PeriodResult | null {
  if (!period) return null
  const rows = period.rows ?? []
  const rowIds = rows
    .map((row) => row.personId ?? (table ? undefined : row.id))
    .filter((id): id is string => typeof id === 'string' && id.length > 0)
  const total = period.total ?? null
  // 서버가 자르기 전 전체 id를 주면 그대로, 없으면 결과가 다 온 경우에만 줄의 id가 전부
  const complete = Boolean(period.personIds) || (total !== null && total <= rows.length)
  return {
    from: period.from,
    to: period.to,
    total,
    personIds: [...new Set(period.personIds ?? rowIds)],
    notes: rankNotes(rows),
    complete,
  }
}

/** 응답 periods → 프리셋별 결과. 전체가 없으면 서버 기간 결과를 못 쓰는 것으로 봄 */
export function toPeriodResults(response: SearchReadyResponse): PeriodResults | null {
  const raw = response.periods
  const table = response.shape?.type === 'table'
  const all = periodResult(raw?.all, table)
  if (!raw || !all) return null
  const [, ...recent] = periodKeySchema.options
  return {
    all,
    ...(Object.fromEntries(recent.map((key) => [key, periodResult(raw[key], table)])) as Omit<
      PeriodResults,
      'all'
    >),
  }
}

/**
 * 실 API 검색 ready 응답을 관계 그래프 화면용 SearchResult로 변환한다.
 * 답 모양(집계 · 표 포함)과 상관없이 근거 노드가 있으면 그래프로 그림 — 표로는 안 보여 줌.
 * 그릴 노드가 없거나 스키마가 맞지 않을 때만 null.
 */
export function toGraphSearchResult(response: SearchReadyResponse): SearchResult | null {
  const shapeType = response.shape?.type
  const rawEvidence = response.evidence
  if (!rawEvidence || !Array.isArray(rawEvidence.nodes) || rawEvidence.nodes.length === 0) {
    return null
  }

  const parsedGraph = subgraphSchema.safeParse({
    nodes: rawEvidence.nodes,
    edges: rawEvidence.edges ?? [],
  })
  if (!parsedGraph.success) return null

  const notes = rankNotes(response.rows)
  // 서버가 이력을 못 읽었을 때도 busy는 null로 옴. 이력으로 만드는 정렬 기준 · 추천 이유나 하는 일이 있는 사람이 있을 때만 null을 '투입 가능'으로 봄
  const historyRead =
    (response.orders ?? []).length > 0 ||
    Object.keys(notes).length > 0 ||
    (response.people ?? []).some((item) => rawPersonSchema.safeParse(item).data?.busy)
  const people = (response.people ?? []).flatMap((item) => {
    const parsed = rawPersonSchema.safeParse(item)
    if (!parsed.success) return []
    const p = parsed.data
    return [
      {
        id: p.personId,
        name: p.name,
        years: p.years,
        roles: p.roles.map((role) => role.trim()).filter(Boolean),
        phases: formatPhases(p.phases),
        skills: p.skills,
        projectCount: p.projectCount,
        colleagueCount: p.colleagueCount,
        busy: historyRead ? p.busy : (p.busy ?? undefined),
        ...notes[p.personId],
      },
    ]
  })

  const ctx = response.context
  const program = ctx?.program ? { name: ctx.program.name, code: ctx.program.code } : null
  const client = ctx?.client?.name ?? null
  const criteria = ctx?.criteria ?? null
  const from = parseOptionalYearMonth(ctx?.period?.from)
  const to = parseOptionalYearMonth(ctx?.period?.to)
  const period = from || to ? { from, to } : null

  // 사람 행(find · top_n · 사람 표)의 id도 모음 — people 요약이 빠진 사람도 다시 묻기 범위에 들게
  const personRows =
    shapeType === undefined ||
    shapeType === 'find' ||
    shapeType === 'top_n' ||
    (shapeType === 'table' && response.shape?.kind === 'person')
  const rowIds = personRows
    ? (response.rows ?? [])
        .map((row) => row.personId ?? (shapeType === 'table' ? undefined : row.id))
        .filter((id): id is string => typeof id === 'string' && id.length > 0)
    : []
  // shape가 없으면 find로 봄 (LiveSearchResultView 요약과 같은 규칙)
  const personAnswer = shapeType === undefined || shapeType === 'find' || shapeType === 'top_n'
  // people 요약이 빠졌어도 결과 행과 그래프에 함께 있는 사람은 그래프 노드 정보로 채움 (배지 · 목록에 들게).
  if (personAnswer) {
    const missingIds = new Set(rowIds)
    for (const { id } of people) missingIds.delete(id)
    for (const node of parsedGraph.data.nodes) {
      if (node.kind !== 'person' || !missingIds.delete(node.id)) continue
      const { careerYears, topSkills, projectCount, colleagueCount } = node.attrs
      people.push({
        id: node.id,
        name: node.name,
        years: careerYears,
        roles: [],
        phases: '',
        skills: topSkills.map(({ name }) => name),
        projectCount,
        colleagueCount,
        busy: undefined,
        ...notes[node.id],
      })
    }
  }
  const resultPersonIds = [...new Set([...people.map(({ id }) => id), ...rowIds])]

  const parsedResult = searchResultSchema.safeParse({
    sessionId: response.sessionId,
    program,
    client,
    condition: { criteria, period },
    notes: visibleNotes(response.notes),
    people,
    resultPersonIds,
    personAnswer,
    graph: parsedGraph.data,
    periods: toPeriodResults(response),
    periodUnavailable: response.periodUnavailable ?? null,
  })
  return parsedResult.success ? parsedResult.data : null
}
