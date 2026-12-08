import { AxiosError } from 'axios'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import type * as MastersApi from './masters'
import type { MasterList } from './masters'
import { getMasters } from './masters'
import { getQuerySession, masterQueries } from './query-keys'

vi.mock('./masters', async (original) => ({
  ...(await original<typeof MastersApi>()),
  getMasters: vi.fn(),
}))

const deniedError = () =>
  new AxiosError('denied', '403', undefined, undefined, { status: 403 } as never)

it('선택지 조회가 권한 거부를 받으면 열려 있는 마스터 표는 비우고 비활성 캐시는 지운다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.mocked(getMasters).mockReset()
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  })
  const session = getQuerySession()
  const activeListParams = { type: 'program' as const, query: '', page: 0, size: 50 }
  const activeListKey = masterQueries.list(session, activeListParams).queryKey
  const inactiveListKey = masterQueries.list(session, {
    type: 'tech',
    query: '',
    page: 0,
    size: 50,
  }).queryKey
  const otherOptions = masterQueries.options(session, 'tech').queryKey
  const seeded: MasterList = {
    entries: [
      {
        type: 'program',
        code: 'B0001',
        name: '기존 사업',
        category: '고객사 · 일반',
        aliasCount: null,
      },
    ],
    total: 1,
    counts: { program: 1 },
    page: 0,
    size: 50,
  }
  const emptySeeded: MasterList = { ...seeded, entries: [] }
  client.setQueryData(activeListKey, seeded)
  client.setQueryData(inactiveListKey, emptySeeded)
  client.setQueryData(otherOptions, [])
  vi.mocked(getMasters).mockRejectedValue(deniedError())

  function ActiveMasterTable() {
    const { data } = useQuery(masterQueries.list(session, activeListParams))
    if (data === null) return createElement('p', null, '접근 불가')
    return createElement(
      'ul',
      null,
      data?.entries.map((e) => createElement('li', { key: e.code }, e.name)),
    )
  }

  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    act(() =>
      root.render(createElement(QueryClientProvider, { client }, createElement(ActiveMasterTable))),
    )
    expect(container.textContent).toContain('기존 사업')

    const result = await act(async () => {
      const value = await client.fetchQuery(masterQueries.options(session, 'client'))
      await new Promise((resolve) => setTimeout(resolve, 0))
      return value
    })

    expect(result).toBeNull()
    expect(client.getQueryData(activeListKey)).toBeNull()
    expect(container.textContent).not.toContain('기존 사업')
    expect(container.textContent).toContain('접근 불가')
    expect(client.getQueryData(inactiveListKey)).toBeUndefined()
    expect(client.getQueryData(otherOptions)).toBeUndefined()
    expect(client.getQueryData(masterQueries.options(session, 'client').queryKey)).toBeNull()
  } finally {
    act(() => root.unmount())
    client.clear()
    vi.unstubAllGlobals()
  }
})

it('마스터 목록 조회가 권한 거부를 받으면 열려 있는 선택지 캐시도 null로 비운다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.mocked(getMasters).mockReset()
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  })
  const session = getQuerySession()
  const activeOptions = masterQueries.options(session, 'client')
  const listOptions = masterQueries.list(session, { type: 'program', query: '', page: 0, size: 50 })
  client.setQueryData(activeOptions.queryKey, [
    { type: 'client', code: 'C0001', name: 'SKT', category: '통신', aliasCount: 0 },
  ])
  vi.mocked(getMasters).mockRejectedValue(deniedError())

  function ActiveOptionsConsumer() {
    const { data } = useQuery(activeOptions)
    return createElement('p', null, data === null ? '선택지 권한 없음' : (data?.[0]?.name ?? ''))
  }

  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    act(() =>
      root.render(
        createElement(QueryClientProvider, { client }, createElement(ActiveOptionsConsumer)),
      ),
    )
    expect(container.textContent).toBe('SKT')

    const result = await act(async () => {
      const value = await client.fetchQuery(listOptions)
      await new Promise((resolve) => setTimeout(resolve, 0))
      return value
    })

    expect(result).toBeNull()
    expect(client.getQueryData(activeOptions.queryKey)).toBeNull()
    expect(container.textContent).toBe('선택지 권한 없음')
  } finally {
    act(() => root.unmount())
    client.clear()
    vi.unstubAllGlobals()
  }
})
