import { isCancel } from 'axios'
import { QueryClient } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAuthStore } from '@/common/stores/auth-store'
import { tokensFor } from '@/test/tokens'

import { getNeighbors } from './graph'
import {
  dashboardQueries,
  getQuerySession,
  graphQueries,
  refreshDashboard,
  searchQueries,
} from './query-keys'
import { getSearchExamples } from './search'

vi.mock('./graph', () => ({ getNeighbors: vi.fn() }))
vi.mock('./search', () => ({ getSearchExamples: vi.fn() }))

const mockGetNeighbors = vi.mocked(getNeighbors)
const NEIGHBORS = { nodes: [], edges: [], total: 0, truncated: false }

function runQueryFn(options: ReturnType<typeof graphQueries.neighbors>) {
  const queryFn = options.queryFn as unknown as (ctx: { signal: AbortSignal }) => Promise<unknown>
  return queryFn({ signal: new AbortController().signal })
}

function shouldRetry(options: ReturnType<typeof graphQueries.neighbors>, failureCount: number) {
  const retry = options.retry as (failureCount: number, error: Error) => boolean
  return retry(failureCount, new Error('network'))
}

describe('graphQueries.neighbors 로그인 세션 경계', () => {
  beforeEach(() => {
    mockGetNeighbors.mockReset()
    mockGetNeighbors.mockResolvedValue(NEIGHBORS)
    useAuthStore.getState().signIn({ ...tokensFor('user-a'), remember: false, afterLogoutId: null })
  })

  it('같은 세션이면 조회하고 한 번 재시도한다', async () => {
    const options = graphQueries.neighbors(getQuerySession(), 'P0768')
    await expect(runQueryFn(options)).resolves.toEqual(NEIGHBORS)
    expect(mockGetNeighbors).toHaveBeenCalledTimes(1)
    expect(shouldRetry(options, 0)).toBe(true)
    expect(shouldRetry(options, 1)).toBe(false)
  })

  it('계정이 바뀐 뒤에는 앞 세션 키의 조회·재시도를 보내지 않는다 (새 계정 토큰으로 나가지 않게)', async () => {
    const options = graphQueries.neighbors(getQuerySession(), 'P0768')
    useAuthStore.getState().signIn({ ...tokensFor('user-b'), remember: false, afterLogoutId: null })

    const error = await runQueryFn(options).catch((e: unknown) => e)
    expect(isCancel(error)).toBe(true)
    expect(mockGetNeighbors).not.toHaveBeenCalled()
    expect(shouldRetry(options, 0)).toBe(false)
  })
})

it('예시 질문이 비어서 왔으면 다음에 다시 받고, 받은 뒤에는 그대로 쓴다', async () => {
  useAuthStore.getState().signIn({ ...tokensFor('user-a'), remember: false, afterLogoutId: null })
  vi.mocked(getSearchExamples).mockResolvedValueOnce([]).mockResolvedValue(['PM 해 본 사람'])
  const client = new QueryClient()
  const load = () => client.fetchQuery(searchQueries.examples(getQuerySession()))
  expect(await load()).toEqual([])
  expect(await load()).toEqual(['PM 해 본 사람'])
  expect(await load()).toEqual(['PM 해 본 사람'])
  expect(getSearchExamples).toHaveBeenCalledTimes(2)
})

describe('refreshDashboard (검토 결정 뒤 홈 요약 · 처리 내역 갱신)', () => {
  beforeEach(() => {
    useAuthStore.getState().signIn({ ...tokensFor('user-a'), remember: false, afterLogoutId: null })
  })

  it('홈 요약과 처리 내역 캐시를 모두 오래된 것으로 표시한다', async () => {
    const client = new QueryClient()
    const session = getQuerySession()
    const summaryKey = dashboardQueries.summary(session).queryKey
    const changesKey = dashboardQueries.changes(session).queryKey
    client.setQueryData(summaryKey, null)
    client.setQueryData(changesKey, null)

    refreshDashboard(client, dashboardQueries.all(session))
    await vi.waitFor(() => {
      expect(client.getQueryState(summaryKey)?.isInvalidated).toBe(true)
      expect(client.getQueryState(changesKey)?.isInvalidated).toBe(true)
    })
  })

  it('다른 계정의 캐시는 건드리지 않는다', async () => {
    const client = new QueryClient()
    const mine = getQuerySession()
    const other = { accountId: 'user-b', version: mine.version }
    const otherKey = dashboardQueries.summary(other).queryKey
    client.setQueryData(otherKey, null)

    refreshDashboard(client, dashboardQueries.all(mine))
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(client.getQueryState(otherKey)?.isInvalidated).toBe(false)
  })
})
