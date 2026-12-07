import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { AxiosError } from 'axios'
import { expect, it, vi } from 'vitest'

import {
  addDictionaryAlias,
  deactivateDictionaryAlias,
  getDictionary,
  type DictionaryList,
} from '@/api/dictionary'
import { dictionaryQueries, getQuerySession } from '@/api/query-keys'
import AliasDictionaryPage from '@/pages/admin/AliasDictionaryPage'

vi.mock('@/api/dictionary', () => ({
  getDictionary: vi.fn(),
  addDictionaryAlias: vi.fn(),
  deactivateDictionaryAlias: vi.fn(),
}))

it('닫은 초안을 비우고, 편집 도중 다른 관리자가 등록한 별칭을 보존한다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  })
  const key = dictionaryQueries.list(getQuerySession(), {
    type: 'tech',
    query: '',
    page: 0,
    size: 50,
  }).queryKey
  const list = (aliases: string[]): DictionaryList => ({
    entries: [{ type: 'tech', code: 'S0001', name: 'Java', category: '언어', aliases }],
    counts: { tech: 1 },
    page: 0,
    size: 50,
    total: 1,
    version: '1',
  })
  client.setQueryData(key, list(['자바']))
  vi.mocked(getDictionary).mockResolvedValue(list(['자바', '타인 별칭', '내 별칭']))
  const container = document.createElement('div')
  const root = createRoot(container)
  const input = () =>
    container.querySelector<HTMLInputElement>('input[placeholder="새 별칭 입력"]')!
  const edit = () =>
    container.querySelector<HTMLButtonElement>('[aria-label="S0001 Java 별칭 편집"]')!.click()
  const typeText = (text: string) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), text)
    input().dispatchEvent(new Event('input', { bubbles: true }))
  }
  try {
    act(() =>
      root.render(
        createElement(QueryClientProvider, { client }, createElement(AliasDictionaryPage)),
      ),
    )
    act(edit)
    act(() => typeText('취소한 초안'))
    act(() => container.querySelector<HTMLButtonElement>('[aria-label="닫기"]')!.click())
    act(edit)
    expect(input().value).toBe('')
    act(() => typeText('내 별칭'))
    await act(async () => {
      client.setQueryData(key, list(['자바', '타인 별칭']))
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(container.querySelector('li')?.textContent).toContain('타인 별칭')
    act(edit)
    expect(input().value).toBe('내 별칭')
    await act(async () =>
      [...container.querySelectorAll('button')]
        .find((button) => button.textContent === '저장')!
        .click(),
    )
    expect(addDictionaryAlias).toHaveBeenCalledExactlyOnceWith({
      type: 'tech',
      code: 'S0001',
      alias: '내 별칭',
    })
    expect(deactivateDictionaryAlias).not.toHaveBeenCalled()
  } finally {
    act(() => root.unmount())
    client.clear()
    vi.unstubAllGlobals()
  }
})

const apiError = (status: number, code: string, message = '이미 처리됨') =>
  new AxiosError(code, String(status), undefined, undefined, {
    status,
    data: { isSuccess: false, code, message, result: null },
  } as never)

it('다른 관리자가 먼저 처리한 별칭은 건너뛰고 나머지를 끝까지 저장한다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.mocked(getDictionary).mockReset()
  vi.mocked(addDictionaryAlias).mockReset()
  vi.mocked(deactivateDictionaryAlias).mockReset()
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  })
  const key = dictionaryQueries.list(getQuerySession(), {
    type: 'tech',
    query: '',
    page: 0,
    size: 50,
  }).queryKey
  const initial: DictionaryList = {
    entries: [{ type: 'tech', code: 'S0001', name: 'Java', category: '언어', aliases: ['자바'] }],
    counts: { tech: 1 },
    page: 0,
    size: 50,
    total: 1,
    version: '1',
  }
  const expectedAliases = ['공통 별칭', '내 별칭']
  client.setQueryData(key, initial)
  vi.mocked(getDictionary).mockResolvedValue({
    ...initial,
    entries: [{ ...initial.entries[0], aliases: expectedAliases }],
  })
  // 공통 별칭: 다른 관리자가 먼저 넣음(409 DICTIONARY4092), 자바: 다른 관리자가 먼저 껐음(404 DICTIONARY4042)
  vi.mocked(addDictionaryAlias).mockImplementation(async ({ alias }) => {
    if (alias === '공통 별칭') throw apiError(409, 'DICTIONARY4092')
    return {} as never
  })
  vi.mocked(deactivateDictionaryAlias).mockRejectedValue(apiError(404, 'DICTIONARY4042'))
  const container = document.createElement('div')
  const root = createRoot(container)
  const input = () =>
    container.querySelector<HTMLInputElement>('input[placeholder="새 별칭 입력"]')!
  const button = (text: string) =>
    [...container.querySelectorAll('button')].find((b) => b.textContent === text)!
  const typeAndAdd = (text: string) => {
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), text)
      input().dispatchEvent(new Event('input', { bubbles: true }))
    })
    act(() => button('추가').click())
  }
  try {
    act(() =>
      root.render(
        createElement(QueryClientProvider, { client }, createElement(AliasDictionaryPage)),
      ),
    )
    act(() =>
      container.querySelector<HTMLButtonElement>('[aria-label="S0001 Java 별칭 편집"]')!.click(),
    )
    typeAndAdd('공통 별칭')
    typeAndAdd('내 별칭')
    // 기존 '자바'를 지움
    act(() => container.querySelector<HTMLButtonElement>('[aria-label="\'자바\' 지우기"]')!.click())
    await act(async () => button('저장').click())
    expect(addDictionaryAlias).toHaveBeenCalledTimes(2)
    expect(addDictionaryAlias).toHaveBeenLastCalledWith({
      type: 'tech',
      code: 'S0001',
      alias: '내 별칭',
    })
    expect(deactivateDictionaryAlias).toHaveBeenCalledTimes(1)
    // 저장 실패 안내(role=alert)가 없고, 재조회된 목록이 캐시와 화면에 반영된다
    expect(container.querySelector('[role="alert"]')).toBeNull()
    await vi.waitFor(() => {
      expect(client.getQueryData<DictionaryList>(key)?.entries[0]?.aliases).toEqual(expectedAliases)
      const row = container.querySelector('li')
      expect(row?.textContent).toContain('공통 별칭')
      expect(row?.textContent).toContain('내 별칭')
      expect(row?.textContent).not.toContain('자바')
    })
  } finally {
    act(() => root.unmount())
    client.clear()
    vi.unstubAllGlobals()
  }
})

it('다른 코드와 충돌(DICTIONARY4091)하면 실패한 별칭을 안내하고 칩을 지운 뒤 재저장하면 나머지만 반영한다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.mocked(getDictionary).mockReset()
  vi.mocked(addDictionaryAlias).mockReset()
  vi.mocked(deactivateDictionaryAlias).mockReset()
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  })
  const key = dictionaryQueries.list(getQuerySession(), {
    type: 'tech',
    query: '',
    page: 0,
    size: 50,
  }).queryKey
  const initial: DictionaryList = {
    entries: [{ type: 'tech', code: 'S0001', name: 'Java', category: '언어', aliases: ['자바'] }],
    counts: { tech: 1 },
    page: 0,
    size: 50,
    total: 1,
    version: '1',
  }
  client.setQueryData(key, initial)
  vi.mocked(getDictionary)
    .mockResolvedValueOnce({
      ...initial,
      entries: [{ ...initial.entries[0], aliases: ['자바', '정상 별칭'] }],
    })
    .mockResolvedValue({
      ...initial,
      entries: [{ ...initial.entries[0], aliases: ['정상 별칭'] }],
    })
  vi.mocked(addDictionaryAlias).mockImplementation(async ({ alias }) => {
    if (alias === '충돌 별칭') {
      throw apiError(409, 'DICTIONARY4091', '다른 코드에 이미 등록된 별칭입니다.')
    }
    return {} as never
  })
  vi.mocked(deactivateDictionaryAlias).mockResolvedValue({} as never)
  const container = document.createElement('div')
  const root = createRoot(container)
  const input = () =>
    container.querySelector<HTMLInputElement>('input[placeholder="새 별칭 입력"]')!
  const button = (text: string) =>
    [...container.querySelectorAll('button')].find((b) => b.textContent === text)!
  const typeAndAdd = (text: string) => {
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), text)
      input().dispatchEvent(new Event('input', { bubbles: true }))
    })
    act(() => button('추가').click())
  }
  try {
    act(() =>
      root.render(
        createElement(QueryClientProvider, { client }, createElement(AliasDictionaryPage)),
      ),
    )
    act(() =>
      container.querySelector<HTMLButtonElement>('[aria-label="S0001 Java 별칭 편집"]')!.click(),
    )
    typeAndAdd('정상 별칭')
    typeAndAdd('충돌 별칭')
    act(() => container.querySelector<HTMLButtonElement>('[aria-label="\'자바\' 지우기"]')!.click())
    await act(async () => button('저장').click())
    expect(addDictionaryAlias).toHaveBeenCalledTimes(2)
    // 추가에서 충돌했으므로 기존 별칭 비활성화는 실행되지 않는다
    expect(deactivateDictionaryAlias).not.toHaveBeenCalled()
    const alertText = container.querySelector('[role="alert"]')?.textContent ?? ''
    expect(alertText).toContain("'충돌 별칭' 등록 실패.")
    expect(alertText).toContain('다른 코드에 이미 등록된 별칭입니다.')
    expect(alertText).toContain('칩을 지운 뒤 다시 입력해 주세요.')
    expect(alertText).toContain('3건 중 1건은 먼저 저장됐어요.')

    // 충돌 칩만 지우고 다시 저장하면 이미 반영된 '정상 별칭'은 재전송하지 않고 '자바'만 비활성화한다
    vi.mocked(addDictionaryAlias).mockClear()
    act(() =>
      container.querySelector<HTMLButtonElement>('[aria-label="\'충돌 별칭\' 지우기"]')!.click(),
    )
    await act(async () => button('저장').click())
    expect(addDictionaryAlias).not.toHaveBeenCalled()
    expect(deactivateDictionaryAlias).toHaveBeenCalledExactlyOnceWith({
      type: 'tech',
      code: 'S0001',
      alias: '자바',
    })
    await vi.waitFor(() => {
      expect(client.getQueryData<DictionaryList>(key)?.entries[0]?.aliases).toEqual(['정상 별칭'])
      const row = container.querySelector('li')
      expect(row?.textContent).toContain('정상 별칭')
      expect(row?.textContent).not.toContain('자바')
    })
  } finally {
    act(() => root.unmount())
    client.clear()
    vi.unstubAllGlobals()
  }
})
