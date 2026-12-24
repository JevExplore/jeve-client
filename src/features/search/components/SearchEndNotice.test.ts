import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getSearchExamples } from '@/api/search'
import type * as SearchApi from '@/api/search'

import { EXAMPLE_QUESTIONS } from './end-guides'
import SearchEndNotice from './SearchEndNotice'

vi.mock('@/api/search', async (original) => ({
  ...(await original<typeof SearchApi>()),
  getSearchExamples: vi.fn(),
}))

describe('SearchEndNotice', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.mocked(getSearchExamples).mockResolvedValue(['가상 고객사 프로젝트를 한 사람'])
  })
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  async function show(props: Partial<Parameters<typeof SearchEndNotice>[0]>) {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    await act(() =>
      root.render(
        createElement(
          QueryClientProvider,
          { client: new QueryClient() },
          createElement(SearchEndNotice, { question: '질문', guide: '안내', ...props }),
        ),
      ),
    )
    // 예시 질문을 받을 때까지
    await act(() => new Promise((resolve) => setTimeout(resolve)))
    return host
  }

  it('사유마다 제목이 다르다', async () => {
    const titles = new Set<string>()
    const reasons = [
      'empty',
      'not_found',
      'no_data',
      'no_condition',
      'off_topic',
      'blocked',
      'too_complex',
      'timeout',
    ]
    for (const reason of reasons) {
      const host = await show({ reason })
      expect(host.textContent).toContain('안내')
      titles.add(host.querySelectorAll('span')[1].textContent)
    }
    expect(titles.size).toBe(reasons.length)
  })

  it('예시를 누르면 바로 묻고, 이어 물은 질문이면 "그중"을 붙인다', async () => {
    const onExample = vi.fn()
    const first = await show({ reason: 'off_topic', onExample })
    await act(() => first.querySelector('button')!.click())
    const next = await show({ reason: 'no_data', onExample, followUp: true })
    await act(() => next.querySelector('button')!.click())
    const example = '가상 고객사 프로젝트를 한 사람'
    expect(onExample.mock.calls).toEqual([[example], [`그중 ${example}`]])
  })

  it('서버 예시를 못 받거나 만들 것이 없으면 어느 데이터에나 있을 만한 예시로 보인다', async () => {
    const texts = (host: HTMLElement) =>
      [...host.querySelectorAll('button')].map((el) => el.textContent)
    vi.mocked(getSearchExamples).mockRejectedValueOnce(new Error('404'))
    expect(texts(await show({ reason: 'off_topic', onExample: vi.fn() }))).toEqual([
      ...EXAMPLE_QUESTIONS,
    ])
    vi.mocked(getSearchExamples).mockResolvedValueOnce([])
    expect(texts(await show({ reason: 'off_topic', onExample: vi.fn() }))).toEqual([
      ...EXAMPLE_QUESTIONS,
    ])
  })

  it('지시를 바꾸려는 질문이나 못 찾은 이름에는 예시를 안 붙인다', async () => {
    for (const reason of ['blocked', 'not_found']) {
      expect((await show({ reason, onExample: vi.fn() })).querySelector('button')).toBeNull()
    }
  })

  it('사유가 없거나 모르는 값이어도 안내는 보인다', async () => {
    const notFound = [{ field: 'client', text: 'LG전자', spans: [{ start: 0, end: 4 }] }]
    const old = await show({ question: 'LG전자 한 사람', notFound })
    expect(old.textContent).toContain('일치하는 항목을 찾지 못했어요')
    expect(old.querySelector('mark')?.textContent).toBe('LG전자')
    for (const reason of [undefined, null, '새 사유', 'constructor']) {
      expect((await show({ reason })).textContent).toContain('이 질문은 검색하지 못했어요')
    }
  })
})
