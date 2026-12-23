import { beforeEach, describe, expect, it, vi } from 'vitest'

import { deleteQuestionHistory } from '@/api/histories'
import type * as HistoriesApi from '@/api/histories'
import {
  buildNotFoundSegments,
  searchApiResponseSchema,
  searchReadySchema,
  visibleNotes,
  type SearchReadyResponse,
} from '@/api/search'
import { useAuthStore } from '@/common/stores/auth-store'
import { useHistoryStore } from '@/features/history'
import { commitInitialSearchResult, useSearchSessionStore } from '@/features/search'

vi.mock('@/api/histories', async (importOriginal) => {
  const actual = await importOriginal<typeof HistoriesApi>()
  return {
    ...actual,
    deleteQuestionHistory: vi.fn().mockResolvedValue(undefined),
  }
})

const mockedDeleteQuestionHistory = vi.mocked(deleteQuestionHistory)

const SAMPLE_READY: SearchReadyResponse = {
  status: 'ready',
  sessionId: 's-1',
  notes: ['조건을 적용했어요'],
  shape: { type: 'find' },
  total: 64,
  rows: [{ personId: 'V0011', personName: '홍길동' }],
  historyId: '60000d8f-ad08-4ced-9c6b-966cfad2c889',
}

describe('searchApiResponseSchema', () => {
  it('parses live ready response with historyId and rows', () => {
    const parsed = searchApiResponseSchema.parse(SAMPLE_READY)
    expect(parsed.status).toBe('ready')
    if (parsed.status === 'ready') {
      expect(parsed.total).toBe(64)
      expect(parsed.historyId).toBe('60000d8f-ad08-4ced-9c6b-966cfad2c889')
    }
  })

  it('drops the truncated-graph note and keeps other notes', () => {
    expect(
      visibleNotes(['조건을 적용했어요', '결과가 많아 관계 그래프는 일부만 보여 드려요.']),
    ).toEqual(['조건을 적용했어요'])
    expect(visibleNotes(null)).toEqual([])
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
})

describe('조건별 인원', () => {
  it('conditions 모양이 달라도 검색 결과는 읽는다', () => {
    const ready = { status: 'ready', sessionId: 's-1', shape: { type: 'find' }, total: 0, rows: [] }
    const good = [{ key: '0.tech', label: 'Kafka', total: 3 }]
    expect(searchReadySchema.parse({ ...ready, conditions: good }).conditions).toEqual(good)
    expect(searchReadySchema.parse({ ...ready, conditions: [{ key: 1 }] }).conditions).toEqual([])
    expect(searchReadySchema.parse(ready).conditions).toBeUndefined()
  })
})

describe('buildNotFoundSegments', () => {
  it('slices using Unicode code points rather than UTF-16 code units', () => {
    const question = '🔍 LG전자 프로젝트에서 몽고 쓴 사람'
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

describe('search session and history isolation regressions', () => {
  beforeEach(() => {
    mockedDeleteQuestionHistory.mockReset()
    mockedDeleteQuestionHistory.mockResolvedValue(undefined)
    // sessionVersion을 매번 올려 deletedHistoryIds와 pending 상태를 초기화
    const nextVersion = useAuthStore.getState().sessionVersion + 1
    useAuthStore.setState({ sessionVersion: nextVersion, accountId: 'user-a' })
    useHistoryStore.setState({ records: [] })
    useSearchSessionStore.setState({ sessions: {} })
  })

  it('ignores stale account responses after sessionVersion changes', () => {
    const oldVersion = useAuthStore.getState().sessionVersion
    useAuthStore.setState({ sessionVersion: oldVersion + 1, accountId: 'user-b' })

    const path = commitInitialSearchResult('계정 A 질문', SAMPLE_READY, oldVersion)
    expect(path).toBeNull()
    expect(useHistoryStore.getState().records).toHaveLength(0)
    expect(Object.keys(useSearchSessionStore.getState().sessions)).toHaveLength(0)

    const applied = useSearchSessionStore
      .getState()
      .appendTurn(
        SAMPLE_READY.historyId!,
        { question: '계정 A 후속', askedAt: '2026-12-03T01:02:00Z', response: SAMPLE_READY },
        oldVersion,
      )
    expect(applied).toBe(false)
    expect(Object.keys(useSearchSessionStore.getState().sessions)).toHaveLength(0)
  })

  it('clears cached session on history delete and blocks late follow-up & sidebar resurrection', async () => {
    const version = useAuthStore.getState().sessionVersion
    const id = SAMPLE_READY.historyId!
    const path = commitInitialSearchResult('SK하이닉스 프로젝트 한 사람', SAMPLE_READY, version)
    expect(path).toBe(`/search/${id}`)
    expect(useSearchSessionStore.getState().sessions[id]).toBeDefined()

    useHistoryStore.getState().remove(id)
    await Promise.resolve()
    expect(useHistoryStore.getState().records).toHaveLength(0)
    expect(useSearchSessionStore.getState().sessions[id]).toBeUndefined()

    // 삭제 완료 뒤 늦게 도착한 이어 묻기 응답은 false 반환, 세션·사이드바 모두 되살리지 않음
    const applied = useSearchSessionStore.getState().appendTurn(
      id,
      {
        question: '이 중 PM 맡은 사람',
        askedAt: '2026-12-03T01:03:00Z',
        response: { ...SAMPLE_READY, sessionId: 's-2', total: 10 },
      },
      version,
    )
    expect(applied).toBe(false)
    expect(useSearchSessionStore.getState().sessions[id]).toBeUndefined()

    useHistoryStore.getState().upsertServerRecord(
      {
        id,
        title: 'SK하이닉스 프로젝트 한 사람',
        question: 'SK하이닉스 프로젝트 한 사람',
        pinned: false,
        resultCount: 10,
        askedAt: '2026-12-03T01:00:00Z',
        updatedAt: '2026-12-03T01:03:00Z',
      },
      version,
    )
    expect(useHistoryStore.getState().records).toHaveLength(0)

    // 삭제 전에 출발했던 목록 조회 응답이 DELETE 완료 후 도착해도 삭제된 기록을 복원하지 않음
    useHistoryStore.getState().hydrate([
      {
        id,
        title: 'SK하이닉스 프로젝트 한 사람',
        question: 'SK하이닉스 프로젝트 한 사람',
        pinned: false,
        resultCount: 64,
        askedAt: '2026-12-03T01:00:00Z',
        updatedAt: '2026-12-03T01:00:00Z',
      },
    ])
    expect(useHistoryStore.getState().records).toHaveLength(0)
  })

  it('restores deleted flag and session when DELETE fails so follow-ups still work', async () => {
    mockedDeleteQuestionHistory.mockRejectedValueOnce(new Error('network error'))
    const version = useAuthStore.getState().sessionVersion
    const id = SAMPLE_READY.historyId!
    commitInitialSearchResult('SK하이닉스 프로젝트 한 사람', SAMPLE_READY, version)

    useHistoryStore.getState().remove(id)
    // DELETE 실패 후 microtask flush
    await vi.waitFor(() => {
      expect(useHistoryStore.getState().records).toHaveLength(1)
    })
    expect(useSearchSessionStore.getState().isDeleted(id)).toBe(false)
    expect(useSearchSessionStore.getState().sessions[id]).toBeDefined()

    const applied = useSearchSessionStore.getState().appendTurn(
      id,
      {
        question: '이 중 PM 맡은 사람',
        askedAt: '2026-12-03T01:04:00Z',
        response: { ...SAMPLE_READY, sessionId: 's-2', total: 10 },
      },
      version,
    )
    expect(applied).toBe(true)
    expect(useSearchSessionStore.getState().sessions[id]?.turns).toHaveLength(2)
  })

  it('promotes ephemeral session key to real historyId via moveSessionKey', () => {
    const version = useAuthStore.getState().sessionVersion
    const ephemeralKey = 'session-s-ephemeral'
    const realHistoryId = '70000d8f-ad08-4ced-9c6b-966cfad2c889'
    useSearchSessionStore.getState().setInitialTurn(
      ephemeralKey,
      null,
      {
        question: '임시 질문',
        askedAt: '2026-12-03T01:00:00Z',
        response: { ...SAMPLE_READY, sessionId: 's-ephemeral', historyId: null },
      },
      version,
    )
    const moved = useSearchSessionStore
      .getState()
      .moveSessionKey(ephemeralKey, realHistoryId, version)
    expect(moved).toBe(true)
    expect(useSearchSessionStore.getState().sessions[ephemeralKey]).toBeUndefined()
    expect(useSearchSessionStore.getState().sessions[realHistoryId]?.historyId).toBe(realHistoryId)
  })

  it('inserts new server record and updates resultCount without duplicating on hydrate', () => {
    const version = useAuthStore.getState().sessionVersion
    const id = SAMPLE_READY.historyId!
    const base = {
      id,
      title: 'SK하이닉스 프로젝트 한 사람',
      question: 'SK하이닉스 프로젝트 한 사람',
      pinned: false,
      resultCount: 64,
      askedAt: '2026-12-03T01:00:00Z',
      updatedAt: '2026-12-03T01:00:00Z',
    }
    useHistoryStore.getState().upsertServerRecord(base, version)
    useHistoryStore.getState().upsertServerRecord({ ...base, resultCount: 10 }, version)
    useHistoryStore.getState().hydrate([{ ...base, resultCount: 10 }])

    expect(useHistoryStore.getState().records).toHaveLength(1)
    expect(useHistoryStore.getState().records[0].resultCount).toBe(10)
  })
})
