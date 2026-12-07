import { QueryClient, QueryClientProvider, onlineManager, useQuery } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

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
