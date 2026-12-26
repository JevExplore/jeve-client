import { describe, expect, it } from 'vitest'

import type { SearchReadyResponse } from '@/api/search'

import type { GraphNode, ProjectHistory } from '../types'
import { describeLastAction, queryNotice } from './explorer-status'
import { toGraphSearchResult } from './from-search-response'
import { splitQueryPeople } from './graph-filter'
import { formatPeriod, projectBadge, projectMetaLabel } from './person-detail'

const SAMPLE_PERSON_NODE = {
  id: 'V0067',
  kind: 'person',
  name: '김민수',
  attrs: {
    startYm: '2016-01',
    hireYm: '2020-03',
    careerYears: 10,
    projectCount: 5,
    colleagueCount: 3,
    topSkills: [{ id: 'S0001', name: 'Java' }],
  },
}

const SAMPLE_PROJECT_NODE = {
  id: 'P0768',
  kind: 'project',
  name: 'KEPLA 1차',
  attrs: {
    start: '2022-01',
    end: '2022-12',
    client: null,
    domain: null,
    program: null,
    phase: null,
    headcount: 4,
  },
}

const SAMPLE_EDGE = {
  id: 'V0067-PARTICIPATED_IN-P0768',
  type: 'PARTICIPATED_IN',
  source: 'V0067',
  target: 'P0768',
  attrs: {
    roles: [{ id: 'R0015', name: 'DBA' }],
    techs: [{ id: 'S0001', name: 'Java' }],
    start: '2022-01',
    end: '2022-12',
    periods: [{ start: '2022-01', end: '2022-12' }],
    days: 365,
    durationMonths: null,
    planned: false,
    coParticipantCount: 3,
  },
}

describe('graph feature utilities', () => {
  it('converts live SearchReadyResponse with nullable context and 20 master roles to SearchResult', () => {
    const ready: SearchReadyResponse = {
      status: 'ready',
      sessionId: 'sess-1',
      notes: ['그래프 일부 절단'],
      shape: { type: 'find' },
      total: 1,
      rows: [{ personId: 'V0067', personName: '김민수' }],
      context: {
        program: null,
        client: { code: 'C0001', name: 'SK텔레콤' },
        criteria: null,
        period: null,
      },
      people: [
        {
          personId: 'V0067',
          name: '김민수',
          years: 10,
          roles: ['DBA', '', '  '],
          phases: [],
          skills: ['Java'],
          projectCount: 5,
          colleagueCount: 3,
        },
      ],
      evidence: {
        nodes: [SAMPLE_PERSON_NODE, SAMPLE_PROJECT_NODE],
        edges: [SAMPLE_EDGE],
        paths: { V0067: ['V0067-PARTICIPATED_IN-P0768'] },
      },
    }

    const result = toGraphSearchResult(ready)
    expect(result).not.toBeNull()
    expect(result?.sessionId).toBe('sess-1')
    expect(result?.program).toBeNull()
    expect(result?.client).toBe('SK텔레콤')
    expect(result?.people[0].roles).toEqual(['DBA'])
    expect(result?.graph.nodes).toHaveLength(2)
    expect(result?.graph.edges).toHaveLength(1)
  })

  it('이력을 읽은 흔적이 없으면 하는 일이 없다는 답을 모르는 것으로 둔다', () => {
    const person = (personId: string, busy: string | null) => ({ personId, name: personId, busy })
    const busyOf = (extra: Partial<SearchReadyResponse>) =>
      toGraphSearchResult({
        status: 'ready',
        sessionId: 'sess-busy',
        shape: { type: 'find' },
        total: 1,
        rows: [{ personId: 'V1' }],
        people: [person('V1', null)],
        evidence: { nodes: [SAMPLE_PERSON_NODE], edges: [] },
        ...extra,
      })?.people.map(({ busy }) => busy)
    expect(busyOf({})).toEqual([undefined])
    expect(busyOf({ orders: [{ key: 'name', label: '이름순', selected: true }] })).toEqual([null])
    expect(busyOf({ rows: [{ personId: 'V1', reasons: ['Java 12개월'] }] })).toEqual([null])
    expect(busyOf({ people: [person('V1', null), person('V2', '투입 중')] })).toEqual([
      null,
      '투입 중',
    ])
  })

  it('does not throw when context.period has non-YYYY-MM strings and falls back safely', () => {
    const ready: SearchReadyResponse = {
      status: 'ready',
      sessionId: 'sess-period',
      shape: { type: 'find' },
      total: 1,
      rows: [{ personId: 'V0067', personName: '김민수' }],
      context: {
        program: null,
        client: null,
        criteria: null,
        period: { from: '2025-Q1', to: '2025-12-31' },
      },
      people: [],
      evidence: {
        nodes: [SAMPLE_PERSON_NODE],
        edges: [],
      },
    }

    const result = toGraphSearchResult(ready)
    expect(result).not.toBeNull()
    expect(result?.condition.period).toBeNull()
    // people 요약이 비어도 목록에 보이는 행의 사람은 다시 묻기 범위에 들어감
    expect(result?.resultPersonIds).toEqual(['V0067'])
    // 결과 행과 그래프에 함께 있는 사람은 그래프 노드 정보로 결과 인물에 채움
    expect(result?.people).toEqual([
      {
        id: 'V0067',
        name: '김민수',
        years: 10,
        roles: [],
        phases: '',
        skills: ['Java'],
        projectCount: 5,
        colleagueCount: 3,
        busy: undefined,
      },
    ])
  })

  it('fills people only from rows that are also person nodes in the graph', () => {
    const result = toGraphSearchResult({
      status: 'ready',
      sessionId: 'sess-fill',
      shape: { type: 'find' },
      total: 2,
      // V0099는 그래프에 없음 → 결과 인물에 안 넣고 '그래프에 없는 결과'로 남김
      rows: [{ personId: 'V0067' }, { personId: 'V0099' }],
      context: null,
      people: [],
      evidence: { nodes: [SAMPLE_PERSON_NODE], edges: [] },
    })
    expect(result?.people.map(({ id }) => id)).toEqual(['V0067'])
    expect(result?.resultPersonIds).toEqual(['V0067', 'V0099'])

    // 표 결과는 채우지 않음
    const table = toGraphSearchResult({
      status: 'ready',
      sessionId: 'sess-fill-table',
      shape: { type: 'table', kind: 'person' },
      total: 1,
      rows: [{ personId: 'V0067' }],
      context: null,
      people: [],
      evidence: { nodes: [SAMPLE_PERSON_NODE], edges: [] },
    })
    expect(table?.people).toEqual([])
  })

  it('marks person answers (find · top_n · no shape) only, not tables', () => {
    const base = {
      status: 'ready' as const,
      sessionId: 'sess-shape',
      total: 58,
      context: null,
      people: [],
      evidence: { nodes: [SAMPLE_PERSON_NODE], edges: [] },
    }
    expect(toGraphSearchResult({ ...base, shape: { type: 'find' } })?.personAnswer).toBe(true)
    expect(toGraphSearchResult({ ...base, shape: { type: 'top_n' } })?.personAnswer).toBe(true)
    // shape가 없으면 find로 봄
    expect(toGraphSearchResult(base)?.personAnswer).toBe(true)
    // 표 결과는 질문 기록 요약을 결과 인물 수로 덮지 않음
    expect(
      toGraphSearchResult({ ...base, shape: { type: 'table', kind: 'project' } })?.personAnswer,
    ).toBe(false)
  })

  it('collects result person ids from people and person rows (dedup), not from non-person tables', () => {
    const base = {
      status: 'ready' as const,
      sessionId: 'sess-ids',
      total: 2,
      context: null,
      people: [{ personId: 'V0067', name: '김민수', roles: ['PM'] }],
      evidence: { nodes: [SAMPLE_PERSON_NODE], edges: [] },
    }
    const find = toGraphSearchResult({
      ...base,
      shape: { type: 'find' },
      rows: [{ personId: 'V0067' }, { personId: 'V0090' }],
    })
    expect(find?.resultPersonIds).toEqual(['V0067', 'V0090'])

    const projectTable = toGraphSearchResult({
      ...base,
      shape: { type: 'table', kind: 'project' },
      rows: [{ projectId: 'P0768', id: 'P0768' }],
    })
    expect(projectTable?.resultPersonIds).toEqual(['V0067'])
  })

  it('splitQueryPeople moves filter-hidden and filter-dimmed people to excluded', () => {
    const { visible, excluded } = splitQueryPeople(
      ['V0001', 'V0002', 'V0003'],
      new Set(['V0002']),
      new Set(['V0003', 'P0768']),
    )
    expect(visible).toEqual(['V0001'])
    expect(excluded).toEqual(['V0002', 'V0003'])
  })

  it('returns null instead of throwing when final schema validation fails', () => {
    const malformed = {
      status: 'ready',
      sessionId: 12345,
      shape: { type: 'find' },
      total: 1,
      rows: [],
      evidence: {
        nodes: [SAMPLE_PERSON_NODE],
        edges: [],
      },
    } as unknown as SearchReadyResponse

    expect(() => toGraphSearchResult(malformed)).not.toThrow()
    expect(toGraphSearchResult(malformed)).toBeNull()
  })

  it('returns null for numeric shape or empty evidence', () => {
    const countReady: SearchReadyResponse = {
      status: 'ready',
      sessionId: 'sess-2',
      shape: { type: 'count' },
      total: 1,
      rows: [{ value: 12 }],
      evidence: { nodes: [], edges: [] },
    }
    expect(toGraphSearchResult(countReady)).toBeNull()
  })

  it('draws a graph for count shape too when evidence nodes come with it', () => {
    const countWithEvidence: SearchReadyResponse = {
      status: 'ready',
      sessionId: 'sess-3',
      shape: { type: 'count' },
      total: 1,
      rows: [{ value: 1 }],
      evidence: { nodes: [SAMPLE_PERSON_NODE], edges: [] },
    }
    expect(toGraphSearchResult(countWithEvidence)).not.toBeNull()
  })

  it('describes truncated neighbor expansion without claiming all connections are shown', () => {
    const nodes = new Map<string, GraphNode>([['V0067', SAMPLE_PERSON_NODE as GraphNode]])
    const status = describeLastAction(
      { type: 'expanded', id: 'V0067', added: [], total: 120, truncated: true },
      { nodes, query: null, hidden: new Set(), dimmed: new Set() },
    )
    expect(status).toBe('김민수에 연결된 대상 120개 중 일부만 표시돼 있어요.')
  })

  it('formats ongoing periods and pre-hire project labels cleanly', () => {
    const ongoing: ProjectHistory = {
      id: 'prog-P0900-0',
      code: 'P0900',
      inHouse: true,
      name: 'KEPLA 2차',
      phase: '2차',
      period: { from: '2025-06', to: null },
      role: 'PM',
      skills: ['Java'],
      sourceName: null,
    }
    const preHire: ProjectHistory = {
      id: 'hist-pre-1',
      code: null,
      inHouse: false,
      name: '삼성전자 (입사 전)',
      phase: null,
      period: null,
      role: 'PL',
      skills: ['Oracle'],
      sourceName: null,
    }
    expect(formatPeriod(ongoing.period)).toBe('2025.06 – 진행 중')
    expect(projectMetaLabel(preHire)).toBe('입사 전 · PL')
    expect(projectBadge(preHire)).toBe('입사전')
  })
})

describe('queryNotice', () => {
  const none = new Set<string>()
  it('질의 없이 결과 인물이 전부 필터에 가려지면 알림', () => {
    expect(queryNotice(null, { hidden: new Set(['A']), dimmed: new Set(['B']) }, ['A', 'B'])).toBe(
      'results-filtered',
    )
    expect(queryNotice(null, { hidden: new Set(['A']), dimmed: none }, ['A', 'B'])).toBeNull()
    expect(queryNotice(null, { hidden: none, dimmed: none }, [])).toBeNull()
  })
})
