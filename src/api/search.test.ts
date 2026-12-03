import { beforeEach, describe, expect, it } from 'vitest'

import {
  buildNotFoundSegments,
  searchApiResponseSchema,
  tryConvertToGraphSearchResult,
  type SearchReadyResponse,
} from '@/api/search'
import { useHistoryStore } from '@/features/history'

describe('searchApiResponseSchema', () => {
  it('parses live ready response without evidence (pre-#77)', () => {
    const parsed = searchApiResponseSchema.parse({
      status: 'ready',
      sessionId: 's-1',
      notes: ['조건을 적용했어요'],
      shape: { type: 'find' },
      total: 64,
      rows: [{ personId: 'V0011', personName: '홍길동' }],
      historyId: '60000d8f-ad08-4ced-9c6b-966cfad2c889',
    })
    expect(parsed.status).toBe('ready')
    if (parsed.status === 'ready') {
      expect(parsed.total).toBe(64)
      expect(parsed.historyId).toBe('60000d8f-ad08-4ced-9c6b-966cfad2c889')
      expect(tryConvertToGraphSearchResult(parsed)).toBeNull()
    }
  })

  it('parses end response with guide and notFound spans', () => {
    const parsed = searchApiResponseSchema.parse({
      status: 'end',
      guide: "고객사 목록에서 'LG전자'를 찾지 못했어요.",
      notFound: [{ field: 'client', text: 'LG전자', spans: [{ start: 0, end: 4 }] }],
    })
    expect(parsed.status).toBe('end')
    if (parsed.status === 'end') {
      expect(parsed.notFound).toHaveLength(1)
      expect(parsed.notFound?.[0].spans).toEqual([{ start: 0, end: 4 }])
    }
  })

  it('converts ready response with valid evidence into graph SearchResult', () => {
    const ready: SearchReadyResponse = {
      status: 'ready',
      sessionId: 's-2',
      shape: { type: 'find' },
      total: 1,
      rows: [{ personId: 'V0011', personName: '홍길동' }],
      context: {
        program: { code: 'B0012', name: 'KEPLA' },
        client: { code: 'C0007', name: 'SK하이닉스' },
        criteria: 'program',
        period: { from: '2022-01', to: '2026-06' },
      },
      people: [
        {
          personId: 'V0011',
          name: '홍길동',
          years: 12,
          roles: ['PM'],
          phases: ['1차', '2차'],
          skills: ['Java'],
          projectCount: 10,
          colleagueCount: 20,
        },
      ],
      evidence: {
        nodes: [
          {
            id: 'V0011',
            kind: 'person',
            name: '홍길동',
            attrs: {
              startYm: '2014-03',
              hireYm: '2016-01',
              careerYears: 12,
              projectCount: 10,
              colleagueCount: 20,
              topSkills: [{ id: 'S0041', name: 'Java' }],
            },
          },
        ],
        edges: [],
      },
    }

    const converted = tryConvertToGraphSearchResult(ready)
    expect(converted).not.toBeNull()
    expect(converted?.program).toEqual({ code: 'B0012', name: 'KEPLA' })
    expect(converted?.condition.period).toEqual({ from: '2022.01', to: '2026.06' })
    expect(converted?.people[0].level).toBe('시니어')
    expect(converted?.people[0].phases).toBe('1차·2차')
  })
})

describe('buildNotFoundSegments', () => {
  it('slices using Unicode code points rather than UTF-16 code units', () => {
    // '🔍' is 1 Unicode code point (2 UTF-16 code units)
    const question = '🔍 LG전자 프로젝트에서 몽고 쓴 사람'
    // code points: 0:'🔍', 1:' ', 2:'L', 3:'G', 4:'전', 5:'자' -> [2, 6)
    const segments = buildNotFoundSegments(question, [
      { field: 'client', text: 'LG전자', spans: [{ start: 2, end: 6 }] },
      { field: 'tech', text: '몽고', spans: [{ start: 14, end: 16 }] },
    ])
    expect(segments).toEqual([
      { text: '🔍 ', highlighted: false },
      { text: 'LG전자', highlighted: true, field: 'client' },
      { text: ' 프로젝트에서 ', highlighted: false },
      { text: '몽고', highlighted: true, field: 'tech' },
      { text: ' 쓴 사람', highlighted: false },
    ])
  })

  it('merges overlapping spans and clamps out-of-range indices', () => {
    const segments = buildNotFoundSegments('LG전자 검색', [
      { field: 'client', text: 'LG전', spans: [{ start: 0, end: 3 }] },
      { field: 'client', text: '전자', spans: [{ start: 2, end: 99 }] },
    ])
    expect(segments).toEqual([{ text: 'LG전자 검색', highlighted: true, field: 'client' }])
  })
})

describe('useHistoryStore.upsertServerRecord', () => {
  beforeEach(() => {
    useHistoryStore.setState({ records: [] })
  })

  it('inserts new server record and updates resultCount without duplicating on hydrate', () => {
    const id = '60000d8f-ad08-4ced-9c6b-966cfad2c889'
    const base = {
      id,
      title: 'SK하이닉스 프로젝트 한 사람',
      question: 'SK하이닉스 프로젝트 한 사람',
      pinned: false,
      resultCount: 64,
      askedAt: '2026-12-03T01:00:00Z',
      updatedAt: '2026-12-03T01:00:00Z',
    }
    useHistoryStore.getState().upsertServerRecord(base)
    expect(useHistoryStore.getState().records).toHaveLength(1)
    expect(useHistoryStore.getState().records[0].resultCount).toBe(64)

    useHistoryStore.getState().upsertServerRecord({
      ...base,
      resultCount: 10,
      updatedAt: '2026-12-03T01:01:00Z',
    })
    expect(useHistoryStore.getState().records).toHaveLength(1)
    expect(useHistoryStore.getState().records[0].resultCount).toBe(10)

    // Subsequent server hydrate replaces cleanly without local duplicates
    useHistoryStore.getState().hydrate([
      {
        ...base,
        resultCount: 10,
        updatedAt: '2026-12-03T01:01:00Z',
      },
    ])
    expect(useHistoryStore.getState().records).toHaveLength(1)
  })
})
