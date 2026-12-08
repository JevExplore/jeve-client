import { QueryClient, QueryClientProvider, onlineManager, useQuery } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { AxiosError } from 'axios'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import { addDictionaryAlias } from '@/api/dictionary'
import type * as MastersApi from '@/api/masters'
import { createMaster, getMasters } from '@/api/masters'
import { getQuerySession, masterQueries } from '@/api/query-keys'
import { useAuthStore } from '@/common/stores/auth-store'
import { useCreateMaster } from './useCreateMaster'

vi.mock('@/api/masters', async (original) => ({
  ...(await original<typeof MastersApi>()),
  getMasters: vi.fn(),
  createMaster: vi.fn(),
}))
vi.mock('@/api/dictionary', () => ({ addDictionaryAlias: vi.fn() }))

it('마스터 표 재조회가 끝나지 않아도 등록은 바로 성공으로 끝난다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const params = { type: 'program' as const, query: '', page: 0, size: 50 }
  const created = {
    type: 'program' as const,
    code: 'B0001',
    name: '신규 사업',
    category: '고객사 · 일반',
    aliasCount: null,
    changeId: 'change-1',
  }
  vi.mocked(createMaster).mockResolvedValue(created)
  // 첫 조회는 빨리 끝나고, 등록 뒤 재조회는 끝나지 않음 (타임아웃 · 재시도 중인 표)
  vi.mocked(getMasters)
    .mockResolvedValueOnce({ entries: [], total: 0, counts: {}, page: 0, size: 50 })
    .mockImplementation(() => new Promise(() => {}))
  let mutation!: ReturnType<typeof useCreateMaster>
  function Harness() {
    useQuery(masterQueries.list(getQuerySession(), params)) // 뒤에 떠 있는 마스터 표
    mutation = useCreateMaster()
    return null
  }
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    await act(async () =>
      root.render(createElement(QueryClientProvider, { client }, createElement(Harness))),
    )
    await act(async () => {
      mutation.mutate({
        body: { type: 'program', name: '신규 사업', clientId: 'C0001', programType: '일반' },
        sessionVersion: useAuthStore.getState().sessionVersion,
      })
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(mutation.isSuccess).toBe(true)
    expect(mutation.isPending).toBe(false)
    expect(mutation.data?.created).toEqual(created)
  } finally {
    act(() => root.unmount())
    client.clear()
    vi.unstubAllGlobals()
  }
})

it('연결이 끊긴 상태에서는 등록을 대기시키지 않고 오류를 반환한다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const client = new QueryClient()
  const root = createRoot(document.createElement('div'))
  let mutation!: ReturnType<typeof useCreateMaster>
  function Harness() {
    mutation = useCreateMaster()
    return null
  }
  const error = new Error('offline')
  vi.mocked(createMaster).mockReset().mockRejectedValue(error)
  onlineManager.setOnline(false)
  try {
    act(() => root.render(createElement(QueryClientProvider, { client }, createElement(Harness))))
    await act(async () => {
      const request = mutation.mutateAsync({
        body: { type: 'tech', name: '테스트', category: '언어' },
        sessionVersion: useAuthStore.getState().sessionVersion,
      })
      const rejected = expect(request).rejects.toBe(error)
      await vi.waitFor(() => expect(createMaster).toHaveBeenCalledOnce())
      await rejected
    })
  } finally {
    act(() => root.unmount())
    client.clear()
    onlineManager.setOnline(true)
    vi.unstubAllGlobals()
  }
})

it.each(['denied', 'timeout'] as const)(
  '마스터 쓰기 실패 %s에서 현재 계정의 조회 캐시만 처리한다',
  async (failure) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    })
    const session = getQuerySession()
    const list = masterQueries.list(session, { type: 'tech', query: '', page: 0, size: 50 })
    const options = masterQueries.options(session, 'tech')
    const inactive = masterQueries.options(session, 'client')
    const other = masterQueries.options({ ...session, version: session.version + 1 }, 'tech')
    const entries = [
      { type: 'tech' as const, code: 'S0001', name: '기존 기술', category: '언어', aliasCount: 0 },
    ]
    const page = { entries, total: 1, counts: {}, page: 0, size: 50 }
    client.setQueryData(list.queryKey, page)
    client.setQueryData(options.queryKey, entries)
    client.setQueryData(inactive.queryKey, [])
    client.setQueryData(other.queryKey, entries)
    vi.mocked(getMasters).mockReset().mockResolvedValue(page)
    const error =
      failure === 'denied'
        ? Object.assign(new AxiosError('denied'), { response: { status: 403 } })
        : new AxiosError('timeout', 'ECONNABORTED')
    vi.mocked(createMaster).mockReset().mockRejectedValue(error)

    let mutation!: ReturnType<typeof useCreateMaster>
    function Harness() {
      useQuery(list)
      useQuery(options)
      mutation = useCreateMaster()
      return null
    }
    const root = createRoot(document.createElement('div'))
    try {
      await act(async () =>
        root.render(createElement(QueryClientProvider, { client }, createElement(Harness))),
      )
      await act(async () => {
        await expect(
          mutation.mutateAsync({
            body: { type: 'tech', name: '새 기술', category: '언어' },
            sessionVersion: session.version,
          }),
        ).rejects.toBe(error)
      })
      expect(client.getQueryData(other.queryKey)).toEqual(entries)
      expect(createMaster).toHaveBeenCalledOnce()
      if (failure === 'denied') {
        expect(client.getQueryData(list.queryKey)).toBeNull()
        expect(client.getQueryData(options.queryKey)).toBeNull()
        expect(client.getQueryData(inactive.queryKey)).toBeUndefined()
        expect(getMasters).not.toHaveBeenCalled()
      } else {
        expect(getMasters).toHaveBeenCalledTimes(2)
        expect(client.getQueryData(list.queryKey)).toEqual(page)
        expect(client.getQueryState(inactive.queryKey)?.isInvalidated).toBe(true)
      }
    } finally {
      act(() => root.unmount())
      client.clear()
      vi.unstubAllGlobals()
    }
  },
)

it('첫 별칭 응답이 시간 초과돼도 만든 마스터의 코드와 확인 안내를 반환한다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const client = new QueryClient()
  const root = createRoot(document.createElement('div'))
  let mutation!: ReturnType<typeof useCreateMaster>
  function Harness() {
    mutation = useCreateMaster()
    return null
  }
  const created = {
    type: 'tech' as const,
    code: 'S0002',
    name: '새 기술',
    category: '언어',
    aliasCount: 0,
    changeId: 'change-2',
  }
  vi.mocked(createMaster).mockReset().mockResolvedValue(created)
  vi.mocked(addDictionaryAlias)
    .mockReset()
    .mockRejectedValue(new AxiosError('timeout', 'ETIMEDOUT'))
  try {
    act(() => root.render(createElement(QueryClientProvider, { client }, createElement(Harness))))
    await act(async () => {
      await expect(
        mutation.mutateAsync({
          body: { type: 'tech', name: created.name, category: created.category },
          firstAlias: '다른 표기',
          sessionVersion: getQuerySession().version,
        }),
      ).resolves.toEqual({
        created,
        aliasError: 'S0002를 추가했어요. 첫 별칭의 등록 여부는 별칭 사전에서 확인해 주세요.',
      })
    })
    expect(addDictionaryAlias).toHaveBeenCalledExactlyOnceWith({
      type: 'tech',
      code: created.code,
      alias: '다른 표기',
    })
  } finally {
    act(() => root.unmount())
    client.clear()
    vi.unstubAllGlobals()
  }
})
