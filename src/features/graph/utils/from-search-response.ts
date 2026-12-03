import { z } from 'zod'

import type { SearchReadyResponse } from '@/api/search'

import { searchResultSchema, subgraphSchema, type SearchResult } from '../types'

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

/**
 * 실 API 검색 ready 응답을 관계 그래프 화면용 SearchResult로 변환한다.
 * 숫자/집계 응답이거나 그릴 그래프 노드가 없으면 null을 돌려줘 목록/표 뷰로 표시한다.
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
  if (!parsedGraph.success) {
    if (import.meta.env.DEV) {
      console.warn('근거 그래프 파싱 실패 — 목록 뷰로 전환합니다.', parsedGraph.error)
    }
    return null
  }

  const people = (response.people ?? []).flatMap((item) => {
    const parsed = rawPersonSchema.safeParse(item)
    if (!parsed.success) return []
    const p = parsed.data
    return [
      {
        id: p.personId,
        name: p.name,
        years: p.years,
        roles: p.roles,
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
  const period = ctx?.period ? { from: ctx.period.from, to: ctx.period.to } : null

  return searchResultSchema.parse({
    sessionId: response.sessionId,
    program,
    client,
    condition: { criteria, period },
    notes: response.notes ?? [],
    people,
    graph: parsedGraph.data,
  })
}
