import { z } from 'zod'

import { visibleNotes, type SearchReadyResponse } from '@/api/search'

import { searchResultSchema, subgraphSchema, yearMonthSchema, type SearchResult } from '../types'

const NON_GRAPH_SHAPES = new Set(['count', 'group_count', 'aggregate', 'value'])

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
})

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

/**
 * 실 API 검색 ready 응답을 관계 그래프 화면용 SearchResult로 변환한다.
 * 숫자/집계 응답이거나 그릴 그래프 노드가 없거나 스키마가 맞지 않으면 null을 돌려줘 목록/표 뷰로 표시한다.
 */
export function toGraphSearchResult(response: SearchReadyResponse): SearchResult | null {
  const shapeType = response.shape?.type
  if (shapeType && NON_GRAPH_SHAPES.has(shapeType)) return null

  const rawEvidence = response.evidence
  if (!rawEvidence || !Array.isArray(rawEvidence.nodes) || rawEvidence.nodes.length === 0) {
    return null
  }

  const parsedGraph = subgraphSchema.safeParse({
    nodes: rawEvidence.nodes,
    edges: rawEvidence.edges ?? [],
  })
  if (!parsedGraph.success) return null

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
  // 그래프에 없는 행은 그대로 두어 '그래프에 없는 결과'로 보임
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
  })
  return parsedResult.success ? parsedResult.data : null
}
