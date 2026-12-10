import { describe, expect, it } from 'vitest'

import type { GraphEdge, GraphNode } from '../types'
import {
  applyGraphFilter,
  countOff,
  DEFAULT_PERIOD_YEARS,
  defaultGraphFilter,
  emptyGraphFilter,
  facetOptions,
  periodYears,
  recentPeriod,
  sameGraphFilter,
  shownResultPeople,
} from './graph-filter'

const person = (id: string): GraphNode => ({
  id,
  name: id,
  kind: 'person',
  attrs: {
    startYm: null,
    hireYm: null,
    careerYears: 5,
    projectCount: 2,
    colleagueCount: 1,
    topSkills: [],
  },
})

const project = (id: string, start: string | null, end: string | null): GraphNode => ({
  id,
  name: id,
  kind: 'project',
  attrs: {
    start,
    end,
    client: null,
    domain: null,
    program: null,
    phase: null,
    headcount: 3,
  },
})

const program = (id: string, start: string | null, end: string | null): GraphNode => ({
  id,
  name: id,
  kind: 'program',
  attrs: {
    type: '단계형',
    client: null,
    phaseCount: 2,
    start,
    end,
  },
})

const participated = (
  source: string,
  target: string,
  start: string | null,
  end: string | null,
  periods: { start: string | null; end: string | null }[] = [],
): GraphEdge => ({
  id: `${source}-${target}`,
  type: 'PARTICIPATED_IN',
  source,
  target,
  attrs: {
    roles: [{ id: 'R1', name: '개발자' }],
    techs: [],
    start,
    end,
    periods,
    days: null,
    durationMonths: null,
    planned: false,
  },
})

const inProgram = (projectId: string, programId: string): GraphEdge => ({
  id: `${projectId}-${programId}`,
  type: 'IN_PROGRAM',
  source: projectId,
  target: programId,
  attrs: { phase: 1 },
})

describe('기간 필터 (applyGraphFilter · periodYears · countOff)', () => {
  const nodes: GraphNode[] = [
    person('U1'),
    project('P-OLD', '2018-01', '2019-12'),
    project('P-OVERLAP', '2021-06', '2023-03'),
    project('P-ONGOING', '2024-01', null),
    project('P-NODATE', null, null),
  ]
  const edges: GraphEdge[] = [
    participated('U1', 'P-OLD', '2018-01', '2019-12'),
    participated('U1', 'P-OVERLAP', '2021-06', '2023-03'),
    participated('U1', 'P-ONGOING', '2024-01', null),
    participated('U1', 'P-NODATE', null, null),
  ]
  const roots = new Set(['U1'])

  it('선택 기간과 겹치는 프로젝트 · 진행 중 프로젝트 · 날짜 없는 프로젝트만 유지하고 기간 밖 프로젝트는 숨김', () => {
    const filter = {
      ...emptyGraphFilter(),
      period: { from: '2023-01', to: '2025-12' },
    }
    const { hiddenNodes, hiddenEdges } = applyGraphFilter(nodes, edges, filter, roots)

    expect(hiddenNodes.has('P-OLD')).toBe(true)
    expect(hiddenEdges.has('U1-P-OLD')).toBe(true)

    expect(hiddenNodes.has('P-OVERLAP')).toBe(false)
    expect(hiddenNodes.has('P-ONGOING')).toBe(false)
    expect(hiddenNodes.has('P-NODATE')).toBe(false)
  })

  it('진행 중(end: null) 프로젝트가 종료일(to) 이후에 시작하면 숨김', () => {
    const filter = {
      ...emptyGraphFilter(),
      period: { from: '2020-01', to: '2023-12' },
    }
    const { hiddenNodes } = applyGraphFilter(nodes, edges, filter, roots)

    expect(hiddenNodes.has('P-ONGOING')).toBe(true)
    expect(hiddenNodes.has('P-OVERLAP')).toBe(false)
  })

  it('참여 선에 여러 구간(periods)이 있으면 하나라도 기간과 겹칠 때 유지함', () => {
    const multiEdge = participated('U1', 'P-NODATE', null, null, [
      { start: '2015-01', end: '2016-06' },
      { start: '2024-03', end: '2024-09' },
    ])
    const filter = {
      ...emptyGraphFilter(),
      period: { from: '2024-01', to: '2024-12' },
    }
    const { hiddenEdges } = applyGraphFilter(
      [person('U1'), project('P-NODATE', null, null)],
      [multiEdge],
      filter,
      roots,
    )
    expect(hiddenEdges.has(multiEdge.id)).toBe(false)
  })

  it('사업 기간이 오래됐더라도 하위 단계 프로젝트가 기간 안에 살아남으면 사업을 유지함', () => {
    const progNodes = [
      person('U1'),
      program('B1', '2018-01', '2020-12'),
      project('P-NEW', '2024-02', '2024-10'),
    ]
    const progEdges = [participated('U1', 'P-NEW', '2024-02', '2024-10'), inProgram('P-NEW', 'B1')]
    const filter = {
      ...emptyGraphFilter(),
      period: { from: '2024-01', to: null },
    }
    const { hiddenNodes } = applyGraphFilter(progNodes, progEdges, filter, roots)
    expect(hiddenNodes.has('P-NEW')).toBe(false)
    expect(hiddenNodes.has('B1')).toBe(false)
  })

  it('from이 to보다 늦게 들어와도 두 경계를 정규화해 필터링함', () => {
    const filter = {
      ...emptyGraphFilter(),
      period: { from: '2025-12', to: '2023-01' },
    }
    const { hiddenNodes } = applyGraphFilter(nodes, edges, filter, roots)
    expect(hiddenNodes.has('P-OLD')).toBe(true)
    expect(hiddenNodes.has('P-OVERLAP')).toBe(false)
  })

  it('기간에 맞는 프로젝트가 참여 기간만 어긋나 선이 끊기면 숨기지 않고 흐리게 남김', () => {
    const filter = { ...emptyGraphFilter(), period: { from: '2025-01', to: '2025-12' } }
    const { hiddenNodes, hiddenEdges, dimmed } = applyGraphFilter(
      [person('U1'), project('P-LONG', '2022-01', '2025-12'), project('P-NODATE', null, null)],
      [
        participated('U1', 'P-LONG', '2022-01', '2023-12'),
        participated('U1', 'P-NODATE', '2021-01', '2021-12'),
      ],
      filter,
      new Set(['U1']),
    )
    expect(hiddenEdges.has('U1-P-LONG')).toBe(true)
    expect(hiddenNodes.has('P-LONG')).toBe(false)
    expect(dimmed.has('P-LONG')).toBe(true)
    expect(hiddenNodes.has('P-NODATE')).toBe(false)
    expect(dimmed.has('P-NODATE')).toBe(true)
  })

  it('periodYears가 그래프의 최소 연도부터 최신 연도까지 내림차순 목록을 만들고 countOff · sameGraphFilter가 기간을 반영함', () => {
    expect(periodYears(nodes, edges, 2026)).toEqual([
      2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018,
    ])
    expect(periodYears([person('U1'), project('P0', null, null)], [], 2026)).toEqual([])

    const facets = facetOptions(nodes, edges)
    const empty = emptyGraphFilter()
    const withPeriod = { ...empty, period: { from: '2023-01', to: null } }

    expect(countOff(empty, facets)).toBe(0)
    expect(countOff(withPeriod, facets)).toBe(1)
    // 날짜 있는 항목이 없는 그래프(인물 · 기술만)에서는 기간을 세지 않음
    expect(countOff(withPeriod, facets, false)).toBe(0)
    expect(sameGraphFilter(empty, withPeriod)).toBe(false)
    expect(sameGraphFilter(withPeriod, { ...empty, period: { from: '2023-01', to: null } })).toBe(
      true,
    )
  })
})

describe('지금 보이는 결과 인물 (shownResultPeople)', () => {
  const nodes: GraphNode[] = [
    person('U1'),
    person('U2'),
    project('P-OLD', '2015-01', '2016-12'),
    project('P-NEW', '2024-01', null),
  ]
  const edges: GraphEdge[] = [
    participated('U1', 'P-OLD', '2015-01', '2016-12'),
    participated('U2', 'P-NEW', '2024-01', null),
  ]
  const people = [{ id: 'U1' }, { id: 'U2' }]
  const roots = new Set(['U1', 'U2'])

  it('필터가 없으면 다 보임', () => {
    const applied = applyGraphFilter(nodes, edges, emptyGraphFilter(), roots)
    expect(shownResultPeople(people, applied).map(({ id }) => id)).toEqual(['U1', 'U2'])
  })

  it('처음부터 걸린 기간 필터(예: 최근 5년)로 선이 다 끊긴 결과 인물은 뺌', () => {
    const filter = { ...emptyGraphFilter(), period: { from: '2021-01', to: null } }
    const applied = applyGraphFilter(nodes, edges, filter, roots)
    // U1은 그래프에 흐리게 남지만 명수에서는 뺌
    expect(applied.dimmed.has('U1')).toBe(true)
    expect(shownResultPeople(people, applied).map(({ id }) => id)).toEqual(['U2'])
  })
})

describe('기본 필터', () => {
  it('최근 N년은 N년 전 1월부터 올해 12월까지', () => {
    expect(recentPeriod(5, new Date(2026, 11, 8))).toEqual({ from: '2021-01', to: '2026-12' })
  })

  it('처음엔 칩은 다 켜고 기간만 최근 5년', () => {
    const filter = defaultGraphFilter()
    expect(filter.off).toEqual(emptyGraphFilter().off)
    expect(filter.period).toEqual(recentPeriod(DEFAULT_PERIOD_YEARS))
  })

  it('질문에 기간이 있으면 최근 5년 대신 그 기간', () => {
    expect(defaultGraphFilter({ from: '2018-01', to: '2018-12' }).period).toEqual({
      from: '2018-01',
      to: '2018-12',
    })
    // 점으로 온 연월도 그래프와 같은 YYYY-MM으로
    expect(defaultGraphFilter({ from: '2018.06', to: '2018.09' }).period).toEqual({
      from: '2018-06',
      to: '2018-09',
    })
    expect(defaultGraphFilter({ from: null, to: null }).period).toEqual(
      recentPeriod(DEFAULT_PERIOD_YEARS),
    )
  })
})
