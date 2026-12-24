import { describe, expect, it } from 'vitest'

import type { SearchReadyResponse } from '@/api/search'

import { carriedFilter } from '../hooks/useResultFilters'
import type { GraphEdge, GraphNode } from '../types'
import { toGraphSearchResult, toPeriodResults } from './from-search-response'
import {
  applyGraphFilter,
  defaultGraphFilter,
  emptyGraphFilter,
  periodModeOf,
  presetKeyOf,
  presetPeriodRule,
  recentPeriod,
  reopenRange,
  shownResultPeople,
} from './graph-filter'
import { inPeriodOrder } from './period-people'

/**
 * 기간 필터 서버 결과 연동 (#268)
 * 예시 (오늘 2026-12-09, 가상 데이터): 신한은행 P1(2016-01 ~ 2026-06), P2(2019-03 ~ 2020-12), P3(2024-01 ~ 2025-06)
 * A P1 2016-01 ~ 2017-12 / B P1 2025-01 ~ 2026-06 / C P2 2019-03 ~ 2020-12 / D P3 날짜 없음 / E P1 날짜 없음
 * 최근 5년 B, D, E / 직접 2019~2020 C, E
 */
const NOW = new Date(2026, 11, 9)

const person = (id: string): GraphNode => ({
  id,
  name: id,
  kind: 'person',
  attrs: {
    startYm: null,
    hireYm: null,
    careerYears: 5,
    projectCount: 1,
    colleagueCount: 1,
    topSkills: [],
  },
})

const project = (id: string, start: string | null, end: string | null): GraphNode => ({
  id,
  name: id,
  kind: 'project',
  attrs: { start, end, client: null, domain: null, program: null, phase: null, headcount: 3 },
})

const program = (id: string): GraphNode => ({
  id,
  name: id,
  kind: 'program',
  attrs: { type: '단계형', client: null, phaseCount: 2, start: '2016-01', end: '2026-06' },
})

const participated = (
  source: string,
  target: string,
  start: string | null,
  end: string | null,
): GraphEdge => ({
  id: `${source}-${target}`,
  type: 'PARTICIPATED_IN',
  source,
  target,
  attrs: {
    roles: [{ id: 'R1', name: '프론트' }],
    techs: [],
    start,
    end,
    periods: start || end ? [{ start, end }] : [],
    days: null,
    durationMonths: null,
    planned: false,
  },
})

const inProgram = (projectId: string, programId: string): GraphEdge =>
  ({
    id: `${projectId}-IN_PROGRAM-${programId}`,
    type: 'IN_PROGRAM',
    source: projectId,
    target: programId,
    attrs: { phase: null },
  }) as GraphEdge

const nodes = [
  ...['A', 'B', 'C', 'D', 'E'].map(person),
  project('P1', '2016-01', '2026-06'),
  project('P2', '2019-03', '2020-12'),
  project('P3', '2024-01', '2025-06'),
]
const edges = [
  participated('A', 'P1', '2016-01', '2017-12'),
  participated('B', 'P1', '2025-01', '2026-06'),
  participated('C', 'P2', '2019-03', '2020-12'),
  participated('D', 'P3', null, null),
  participated('E', 'P1', null, null),
]
const roots = new Set(['A', 'B', 'C', 'D', 'E'])
const withPeriod = (period: { from: string | null; to: string | null }) => ({
  off: { role: [], skill: [], project: [], business: [], client: [] },
  period,
})

describe('서버 기간 결과 기준 그래프 거르기', () => {
  it('최근 5년: 기간 결과 인물만 남고 기간 밖 참여 선과 P2는 숨김', () => {
    const applied = applyGraphFilter(nodes, edges, withPeriod(recentPeriod(5, NOW)), roots, {
      people: new Set(['B', 'D', 'E']),
    })
    const people = shownResultPeople(
      ['A', 'B', 'C', 'D', 'E'].map((id) => ({ id })),
      applied,
    ).map(({ id }) => id)
    expect(people).toEqual(['B', 'D', 'E'])
    expect(applied.hiddenEdges.has('A-P1')).toBe(true)
    expect(applied.hiddenEdges.has('B-P1')).toBe(false)
    expect(applied.hiddenEdges.has('E-P1')).toBe(false)
    expect(applied.hiddenEdges.has('D-P3')).toBe(false)
    // 남은 참여 선이 없는 프로젝트는 흐리게 두지 않고 숨김
    expect(applied.hiddenNodes.has('P2')).toBe(true)
    expect(applied.dimmed.has('P2')).toBe(false)
  })

  it('날짜 없는 참여는 프로젝트 날짜로 보고, 둘 다 없으면 뺌', () => {
    const undated = [...nodes, project('P9', null, null), person('F')]
    const lines = [...edges, participated('F', 'P9', null, null)]
    const applied = applyGraphFilter(
      undated,
      lines,
      withPeriod(recentPeriod(5, NOW)),
      new Set([...roots, 'F']),
      {
        people: null,
      },
    )
    expect(applied.hiddenEdges.has('E-P1')).toBe(false) // 참여 날짜 없음 → P1 날짜(2016~2026)와 겹침
    expect(applied.hiddenEdges.has('F-P9')).toBe(true) // 둘 다 없음
    expect(applied.hiddenNodes.has('P9')).toBe(true)
  })

  it('예전 기준(서버 결과 없음)은 날짜 없는 참여를 그대로 둠', () => {
    const undated = [...nodes, project('P9', null, null), person('F')]
    const lines = [...edges, participated('F', 'P9', null, null)]
    const applied = applyGraphFilter(
      undated,
      lines,
      withPeriod(recentPeriod(5, NOW)),
      new Set([...roots, 'F']),
    )
    expect(applied.hiddenEdges.has('F-P9')).toBe(false)
  })

  it('남은 프로젝트가 없는 사업은 숨김', () => {
    const graph = [...nodes, program('G1')]
    const lines = [...edges, inProgram('P2', 'G1')]
    const applied = applyGraphFilter(graph, lines, withPeriod(recentPeriod(5, NOW)), roots, {
      people: new Set(['B', 'D', 'E']),
    })
    expect(applied.hiddenNodes.has('G1')).toBe(true)
  })

  it('전체 기간이면 아무것도 안 거름', () => {
    const applied = applyGraphFilter(nodes, edges, withPeriod({ from: null, to: null }), roots, {
      people: null,
    })
    expect(applied.hiddenNodes.size).toBe(0)
    expect(applied.hiddenEdges.size).toBe(0)
  })
})

describe('기간 필터 상태', () => {
  it('프리셋 판정', () => {
    expect(presetKeyOf({ from: null, to: null }, NOW)).toBe('all')
    expect(presetKeyOf(recentPeriod(1, NOW), NOW)).toBe('y1')
    expect(presetKeyOf(recentPeriod(3, NOW), NOW)).toBe('y3')
    expect(presetKeyOf(recentPeriod(5, NOW), NOW)).toBe('y5')
    expect(presetKeyOf({ from: '2019-01', to: '2020-12' }, NOW)).toBeNull()
  })

  it('직접 고른 기간을 서버 날짜로 (끝은 그 달 마지막 날, 비면 처음 · 올해 끝)', () => {
    expect(reopenRange({ from: '2019-01', to: '2020-12' }, NOW)).toEqual({
      from: '2019-01-01',
      to: '2020-12-31',
    })
    expect(reopenRange({ from: '2024-01', to: '2024-02' }, NOW)).toEqual({
      from: '2024-01-01',
      to: '2024-02-29',
    })
    expect(reopenRange({ from: '2019-01', to: null }, NOW)).toEqual({
      from: '2019-01-01',
      to: '2026-12-31',
    })
    expect(reopenRange({ from: null, to: '2018-06' }, NOW)).toEqual({
      from: '1900-01-01',
      to: '2018-06-30',
    })
  })

  it('기간 필터 방식', () => {
    expect(periodModeOf({ periods: null, periodUnavailable: null })).toBe('legacy')
    expect(periodModeOf({ periods: null, periodUnavailable: 'asked_period' })).toBe('legacy')
    expect(periodModeOf({ periods: null, periodUnavailable: 'no_history' })).toBe('off')
    expect(periodModeOf({ periods: null, periodUnavailable: 'not_parameterized' })).toBe('off')
    const all = { from: null, to: null, total: 0, personIds: [], complete: true }
    expect(
      periodModeOf({ periods: { all, y1: null, y3: null, y5: null }, periodUnavailable: null }),
    ).toBe('server')
  })
})

describe('응답 기간별 결과 파싱', () => {
  const row = (id: string) => ({ personId: id, personName: id })
  const ready = (extra: Partial<SearchReadyResponse>): SearchReadyResponse => ({
    status: 'ready',
    sessionId: 's-1',
    shape: { type: 'find' },
    total: 5,
    rows: ['A', 'B', 'C', 'D', 'E'].map(row),
    people: [],
    evidence: {
      nodes: [
        {
          id: 'B',
          kind: 'person',
          name: 'B',
          attrs: {
            startYm: null,
            hireYm: null,
            careerYears: 5,
            projectCount: 1,
            colleagueCount: 1,
            topSkills: [],
          },
        },
      ],
      edges: [],
    },
    ...extra,
  })

  it('프리셋마다 결과 인물 id와 전체 수', () => {
    const response = ready({
      periods: {
        all: { from: null, to: null, total: 5, rows: ['A', 'B', 'C', 'D', 'E'].map(row) },
        y1: null,
        y3: { from: '2023-01-01', to: '2026-12-31', total: 0, rows: [] },
        y5: { from: '2021-01-01', to: '2026-12-31', total: 3, rows: ['B', 'D', 'E'].map(row) },
      },
      periodUnavailable: null,
    })
    // 추천순이 아닌 줄에는 이유가 없음
    const notes = {}
    expect(toPeriodResults(response)).toEqual({
      all: {
        from: null,
        to: null,
        total: 5,
        personIds: ['A', 'B', 'C', 'D', 'E'],
        notes,
        complete: true,
      },
      y1: null,
      y3: { from: '2023-01-01', to: '2026-12-31', total: 0, personIds: [], notes, complete: true },
      y5: {
        from: '2021-01-01',
        to: '2026-12-31',
        total: 3,
        personIds: ['B', 'D', 'E'],
        notes,
        complete: true,
      },
    })
    expect(toGraphSearchResult(response)?.periods?.y5?.personIds).toEqual(['B', 'D', 'E'])
  })

  it('추천 이유는 사람에 붙고, 기간을 고르면 그 기간의 순서와 이유로 바뀜', () => {
    const noted = (id: string, reason: string, weak: string | null = null) => ({
      ...row(id),
      reasons: [reason],
      weak,
    })
    const people = ['A', 'B', 'C'].map((id) => ({
      personId: id,
      name: id,
      busy: id === 'A' ? '2027-03까지 투입 예정' : null,
    }))
    const recent = [noted('C', '기간 안에 PM 3개월'), noted('A', '기간 안에 PM 1개월')]
    const result = toGraphSearchResult(
      ready({
        rows: [noted('A', 'PM 60개월', 'Kafka 마지막이 2018-05'), noted('B', 'PM 9개월'), row('C')],
        people,
        periods: {
          all: { from: null, to: null, total: 3, rows: ['A', 'B', 'C'].map(row) },
          y1: { from: '2025-01-01', to: '2026-12-31', total: 2, rows: recent },
          y3: null,
          y5: null,
        },
      }),
    )!
    expect(result.people.map(({ id, reasons, weak, busy }) => [id, reasons, weak, busy])).toEqual([
      ['A', ['PM 60개월'], 'Kafka 마지막이 2018-05', '2027-03까지 투입 예정'],
      ['B', ['PM 9개월'], null, null],
      ['C', undefined, undefined, null],
    ])

    expect(inPeriodOrder(result.people, null)).toBe(result.people)
    // 그 기간에 없는 B는 이유를 그대로 두고 뒤로
    expect(
      inPeriodOrder(result.people, result.periods!.y1!).map(({ id, reasons, weak }) => [
        id,
        reasons,
        weak,
      ]),
    ).toEqual([
      ['C', ['기간 안에 PM 3개월'], null],
      ['A', ['기간 안에 PM 1개월'], null],
      ['B', ['PM 9개월'], null],
    ])
  })

  it('100줄 넘는 기간은 서버가 준 전체 id로 거르고, 없으면 사람으로 안 거름 (#271 리뷰)', () => {
    const many = Array.from({ length: 150 }, (_, i) => `V${i}`)
    const rows = many.slice(0, 100).map(row)
    const all = { from: null, to: null, total: 150, rows, personIds: many }
    const full = toPeriodResults(
      ready({
        periods: { all, y1: null, y3: null, y5: { ...all, from: '2021-01-01', to: '2026-12-31' } },
      }),
    )
    expect(full?.y5?.personIds).toHaveLength(150)
    expect(full?.y5?.complete).toBe(true)
    // 101번째 사람도 숨기지 않음
    expect(presetPeriodRule(full!.y5!).people?.has('V120')).toBe(true)

    const cut = toPeriodResults(
      ready({ periods: { all: { ...all, personIds: null }, y1: null, y3: null, y5: null } }),
    )
    expect(cut?.all.complete).toBe(false)
    expect(cut?.all.personIds).toHaveLength(100)
    expect(presetPeriodRule(cut!.all).people).toBeNull()
  })

  it('기간 필터를 못 쓰는 이유를 그대로 둠', () => {
    const result = toGraphSearchResult(ready({ periods: null, periodUnavailable: 'no_history' }))
    expect(result?.periods).toBeNull()
    expect(result?.periodUnavailable).toBe('no_history')
  })

  it('배포 전 서버 응답(칸 없음)도 읽음', () => {
    const result = toGraphSearchResult(ready({}))
    expect(result?.periods).toBeNull()
    expect(result?.periodUnavailable).toBeNull()
  })
})

describe('이어 묻기에 고른 기간 유지 (#281)', () => {
  const picked = { from: '2019-01', to: '2020-12' }

  it('앞 단계에서 고른 기간으로 시작', () => {
    expect(carriedFilter(null, 'server', picked).period).toEqual(picked)
    expect(carriedFilter(null, 'legacy', picked).period).toEqual(picked)
  })

  it('넘길 기간이 없으면 기본값 (최근 5년)', () => {
    expect(carriedFilter(null, 'server', undefined)).toEqual(defaultGraphFilter(null))
  })

  it('새 질문에 기간이 있으면 그 기간이 우선', () => {
    const asked = { from: '2018-01', to: '2018-12' }
    expect(carriedFilter(asked, 'legacy', picked).period).toEqual(asked)
  })

  it('기간 필터를 못 쓰는 결과는 기간 없이', () => {
    expect(carriedFilter(null, 'off', picked)).toEqual(emptyGraphFilter())
  })
})
