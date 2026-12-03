import { isCancel } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAuthStore } from '@/common/stores/auth-store'
import { tokensFor } from '@/test/tokens'

import { getNeighbors } from './graph'
import { getQuerySession, graphQueries } from './query-keys'

vi.mock('./graph', () => ({ getNeighbors: vi.fn() }))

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
