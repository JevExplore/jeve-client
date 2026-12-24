import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { GraphEdge, GraphNode, SearchResult } from '../types'
import { emptyGraphFilter, shownResultPeople } from '../utils/graph-filter'
import { useGraphExplorer } from './useGraphExplorer'

const person = (id: string): GraphNode => ({
  id,
  name: id,
  kind: 'person',
  attrs: {
    startYm: null,
    hireYm: null,
    careerYears: 5,
    projectCount: 1,
    colleagueCount: 0,
    topSkills: [],
  },
})

const project = (id: string, start: string, end: string | null): GraphNode => ({
  id,
  name: id,
  kind: 'project',
  attrs: { start, end, client: null, domain: null, program: null, phase: null, headcount: 1 },
})

const participated = (source: string, target: string, start: string, end: string | null) =>
  ({
    id: `${source}-${target}`,
    type: 'PARTICIPATED_IN',
    source,
    target,
    attrs: {
      roles: [],
      techs: [],
      start,
      end,
      periods: [],
      days: null,
      durationMonths: null,
      planned: false,
    },
  }) satisfies GraphEdge

const result: SearchResult = {
  sessionId: 'session-1',
  program: null,
  client: null,
  condition: { criteria: null, period: null },
  notes: [],
  personAnswer: true,
  people: ['U1', 'U2'].map((id) => ({
    id,
    name: id,
    years: 5,
    roles: [],
    phases: '',
    skills: [],
    projectCount: 1,
    colleagueCount: 0,
  })),
  graph: {
    nodes: [
      person('U1'),
      person('U2'),
      project('P-OLD', '2015-01', '2016-12'),
      project('P-NEW', '2024-01', null),
    ],
    edges: [
      participated('U1', 'P-OLD', '2015-01', '2016-12'),
      participated('U2', 'P-NEW', '2024-01', null),
    ],
  },
}

// 처음부터 걸린 기간 필터 (예: 최근 5년) — U1은 기간 밖 이력만 있어서 빠짐
const filter = { ...emptyGraphFilter(), period: { from: '2021-01', to: null } }

describe('useGraphExplorer 결과 인물 명수', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('기간 필터를 둔 채 결과만 보기를 켜고 꺼도 명수가 같고, 빠진 결과 인물 카드는 흐리게 그림', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    let explorer: ReturnType<typeof useGraphExplorer> | undefined
    function Probe() {
      explorer = useGraphExplorer(result, filter, null)
      return null
    }
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    const shown = () => shownResultPeople(result.people, explorer!.filteredOut).map(({ id }) => id)
    const look = (id: string) => explorer!.nodes.find((node) => node.id === id)?.look

    try {
      await act(() =>
        root.render(
          createElement(QueryClientProvider, { client: new QueryClient() }, createElement(Probe)),
        ),
      )
      expect(shown()).toEqual(['U2'])
      expect(look('U1')).toBe('dim')

      await act(() => explorer!.setPathOnly(true))
      expect(shown()).toEqual(['U2'])
      expect(look('U1')).toBe('dim')

      await act(() => explorer!.setPathOnly(false))
      expect(shown()).toEqual(['U2'])
    } finally {
      await act(() => root.unmount())
      host.remove()
    }
  })

  it('비교에 담은 사람은 고른 표시와 따로 표시하고, 필터로 빠졌으면 흐린 채로 둔다', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    let explorer: ReturnType<typeof useGraphExplorer> | undefined
    const compared = new Set(['U1'])
    function Probe() {
      explorer = useGraphExplorer(result, filter, null, undefined, undefined, compared)
      return null
    }
    const root = createRoot(document.createElement('div'))
    await act(() =>
      root.render(
        createElement(QueryClientProvider, { client: new QueryClient() }, createElement(Probe)),
      ),
    )
    const people = explorer!.nodes.filter(({ kind }) => kind === 'person')
    expect(people.map((node) => [node.id, node.compared, node.look])).toEqual([
      ['U1', true, 'dim'],
      ['U2', false, 'normal'],
    ])
    await act(() => root.unmount())
  })
})
