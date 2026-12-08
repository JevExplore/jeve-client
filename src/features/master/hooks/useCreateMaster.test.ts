import { QueryClient, QueryClientProvider, onlineManager, useQuery } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { AxiosError } from 'axios'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import { addDictionaryAlias } from '@/api/dictionary'
import type * as MastersApi from '@/api/masters'
import { createMaster, getMasters } from '@/api/masters'
import {
  dashboardQueries,
  dictionaryQueries,
  getQuerySession,
  masterQueries,
} from '@/api/query-keys'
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
    expect(mutation.data).toEqual({ created, aliasError: null, savedFirstAlias: null })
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

it.each(['denied', 'timeout', 'network', 'badGateway', 'gatewayTimeout'] as const)(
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
    const dashboardKey = dashboardQueries.all(session)
    const other = masterQueries.options({ ...session, version: session.version + 1 }, 'tech')
    const entries = [
      { type: 'tech' as const, code: 'S0001', name: '기존 기술', category: '언어', aliasCount: 0 },
    ]
    const page = { entries, total: 1, counts: {}, page: 0, size: 50 }
    client.setQueryData(list.queryKey, page)
    client.setQueryData(options.queryKey, entries)
    client.setQueryData(inactive.queryKey, [])
    client.setQueryData(dashboardKey, { pending: 1 })
    client.setQueryData(other.queryKey, entries)
    vi.mocked(getMasters).mockReset().mockResolvedValue(page)
    const error =
      failure === 'denied'
        ? Object.assign(new AxiosError('denied'), { response: { status: 403 } })
        : failure === 'timeout'
          ? new AxiosError('timeout', 'ECONNABORTED')
          : failure === 'network'
            ? new AxiosError('network', 'ERR_NETWORK')
            : Object.assign(new AxiosError('gateway'), {
                response: { status: failure === 'badGateway' ? 502 : 504 },
              })
    vi.mocked(createMaster).mockReset().mockRejectedValue(error)
    const onSaveError = vi.fn()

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
            onSaveError,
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
        expect(onSaveError).not.toHaveBeenCalled()
      } else {
        expect(getMasters).toHaveBeenCalledTimes(2)
        expect(client.getQueryData(list.queryKey)).toEqual(page)
        expect(client.getQueryState(inactive.queryKey)?.isInvalidated).toBe(true)
        expect(client.getQueryState(dashboardKey)?.isInvalidated).toBe(true)
        expect(onSaveError).toHaveBeenCalledExactlyOnceWith(error)
      }
    } finally {
      act(() => root.unmount())
      client.clear()
      vi.unstubAllGlobals()
    }
  },
)

it.each([
  ['timeout', new AxiosError('timeout', 'ETIMEDOUT')],
  ['network', new AxiosError('network', 'ERR_NETWORK')],
  ['502', Object.assign(new AxiosError('bad gateway'), { response: { status: 502 } })],
  ['504', Object.assign(new AxiosError('gateway timeout'), { response: { status: 504 } })],
] as const)(
  '첫 별칭 응답이 끊겨도(%s) 만든 마스터의 코드와 확인 안내를 반환하고 사전 캐시를 무효화한다',
  async (_, aliasErr) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const client = new QueryClient()
    const session = getQuerySession()
    const dictKey = dictionaryQueries.all(session)
    client.setQueryData(dictKey, { entries: [] })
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
    vi.mocked(addDictionaryAlias).mockReset().mockRejectedValue(aliasErr)
    try {
      act(() => root.render(createElement(QueryClientProvider, { client }, createElement(Harness))))
      await act(async () => {
        await expect(
          mutation.mutateAsync({
            body: { type: 'tech', name: created.name, category: created.category },
            firstAlias: '다른 표기',
            sessionVersion: session.version,
          }),
        ).resolves.toEqual({
          created,
          aliasError: 'S0002를 추가했어요. 첫 별칭의 등록 여부는 별칭 사전에서 확인해 주세요.',
          savedFirstAlias: null,
        })
      })
      expect(addDictionaryAlias).toHaveBeenCalledExactlyOnceWith({
        type: 'tech',
        code: created.code,
        alias: '다른 표기',
      })
      expect(client.getQueryState(dictKey)?.isInvalidated).toBe(true)
    } finally {
      act(() => root.unmount())
      client.clear()
      vi.unstubAllGlobals()
    }
  },
)

it('첫 별칭까지 성공하면 savedFirstAlias를 돌려주고, 폼이 내려간 뒤에도 onSaved가 실행된다', async () => {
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
    code: 'S0003',
    name: 'React',
    category: '프레임워크',
    aliasCount: 0,
    changeId: 'change-3',
  }
  let resolveCreate!: (value: typeof created) => void
  vi.mocked(createMaster)
    .mockReset()
    .mockImplementation(() => new Promise((resolve) => (resolveCreate = resolve)))
  vi.mocked(addDictionaryAlias)
    .mockReset()
    .mockResolvedValue({} as never)
  const onSaved = vi.fn()
  try {
    act(() => root.render(createElement(QueryClientProvider, { client }, createElement(Harness))))
    act(() => {
      mutation.mutate({
        body: { type: 'tech', name: created.name, category: created.category },
        firstAlias: '리액트',
        sessionVersion: getQuerySession().version,
        onSaved,
      })
    })
    // 요청이 진행 중인 상태에서 폼 컴포넌트가 내려감
    await vi.waitFor(() => expect(createMaster).toHaveBeenCalledOnce())
    act(() => root.unmount())
    await act(async () => {
      resolveCreate(created)
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(onSaved).toHaveBeenCalledExactlyOnceWith({
      created,
      aliasError: null,
      savedFirstAlias: '리액트',
    })
  } finally {
    client.clear()
    vi.unstubAllGlobals()
  }
})
