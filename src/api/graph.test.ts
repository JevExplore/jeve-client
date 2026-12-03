import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from '@/api/client'
import type { SearchReadyResponse } from '@/api/search'
import type { GraphNode } from '@/features/graph/types'
import { describeLastAction } from '@/features/graph/utils/explorer-status'
import { toGraphSearchResult } from '@/features/graph/utils/from-search-response'
import { formatPeriod, projectBadge, projectMetaLabel } from '@/features/graph/utils/person-detail'

import { getNeighbors, getPersonDetail, queryGraph } from './graph'

vi.mock('@/api/client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))

const mockGet = vi.mocked(apiClient.get)
const mockPost = vi.mocked(apiClient.post)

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

describe('graph api & toGraphSearchResult', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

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

  it('fetches 1-hop neighbors from /graph/nodes/{id}/neighbors with total and truncated metadata', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        isSuccess: true,
        code: 'COMMON200',
        message: '성공',
        result: {
          nodes: [SAMPLE_PERSON_NODE, SAMPLE_PROJECT_NODE],
          edges: [SAMPLE_EDGE],
          total: 120,
          truncated: true,
        },
      },
    })

    const sub = await getNeighbors('V0067')
    expect(mockGet).toHaveBeenCalledWith(
      '/graph/nodes/V0067/neighbors',
      expect.objectContaining({ params: { limit: 50 } }),
    )
    expect(sub.nodes).toHaveLength(2)
    expect(sub.edges).toHaveLength(1)
    expect(sub.total).toBe(120)
    expect(sub.truncated).toBe(true)
  })

  it('describes truncated neighbor expansion without claiming all connections are shown', () => {
    const nodes = new Map<string, GraphNode>([['V0067', SAMPLE_PERSON_NODE as GraphNode]])
    const status = describeLastAction(
      { type: 'expanded', id: 'V0067', added: [], total: 120, truncated: true },
      { nodes, query: null, hidden: new Set(), dimmed: new Set() },
    )
    expect(status).toBe('김민수에 연결된 대상 120개 중 일부만 표시돼 있어요.')
  })

  it('queries graph follow-up via POST /graph/query and maps items/notes/evidence', async () => {
    mockPost.mockResolvedValueOnce({
      data: {
        isSuccess: true,
        code: 'COMMON200',
        message: '성공',
        result: {
          scope: 'result',
          notes: ['결과 인원 안에서 찾았어요.'],
          items: [
            {
              personId: 'V0067',
              label: '김민수 — Java 보유',
              inResult: true,
              edgeIds: ['V0067-PARTICIPATED_IN-P0768'],
            },
          ],
          evidence: {
            nodes: [SAMPLE_PERSON_NODE],
            edges: [],
          },
        },
      },
    })

    const res = await queryGraph('sess-1', '이 중 Java 경험자', ['V0067'], ['V0090'])
    expect(mockPost).toHaveBeenCalledWith(
      '/graph/query',
      {
        sessionId: 'sess-1',
        question: '이 중 Java 경험자',
        resultPeople: ['V0067'],
        excluded: ['V0090'],
      },
      expect.any(Object),
    )
    expect(res.scope).toBe('result')
    expect(res.notes).toEqual(['결과 인원 안에서 찾았어요.'])
    expect(res.items).toEqual([{ id: 'V0067', label: '김민수 — Java 보유', inResult: true }])
    expect(res.graph.nodes).toHaveLength(1)
  })

  it('fetches person projects via GET /people/{id} without sending sessionId and handles pre-hire null code', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        isSuccess: true,
        code: 'COMMON200',
        message: '성공',
        result: {
          personId: 'V0067',
          clients: [{ code: 'C0002', name: 'SK하이닉스' }],
          skills: ['Java', 'Oracle'],
          reason: null,
          programProjects: [
            {
              code: 'P0900',
              inHouse: true,
              name: 'KEPLA 2차',
              phase: '2차',
              period: { from: '2025-06', to: null },
              role: 'PM',
              skills: ['Java'],
              sourceName: null,
            },
          ],
          history: [
            {
              code: 'P0900',
              inHouse: true,
              name: 'KEPLA 2차',
              phase: '2차',
              period: { from: '2025-06', to: null },
              role: 'PM',
              skills: ['Java'],
              sourceName: null,
            },
            {
              code: null,
              inHouse: false,
              name: '삼성전자 (입사 전)',
              phase: null,
              period: null,
              role: 'PL',
              skills: ['Oracle'],
              sourceName: null,
            },
          ],
        },
      },
    })

    const detail = await getPersonDetail('V0067', {
      businessCode: 'B0012',
      person: { name: '김민수', years: 10 },
    })

    expect(mockGet).toHaveBeenCalledWith(
      '/people/V0067',
      expect.objectContaining({ params: { programCode: 'B0012' } }),
    )
    expect(detail.name).toBe('김민수')
    expect(detail.clients).toEqual(['SK하이닉스'])
    expect(detail.businessProjects).toHaveLength(1)
    expect(detail.history).toHaveLength(2)
    expect(formatPeriod(detail.history[0].period)).toBe('2025.06 – 진행 중')
    expect(projectMetaLabel(detail.history[1])).toBe('입사 전 · PL')
    expect(projectBadge(detail.history[1], false)).toBe('입사전')
  })
})
