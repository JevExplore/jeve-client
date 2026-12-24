import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { AxiosError, type AxiosResponse } from 'axios'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  getSearchExamples,
  refineSearch,
  sendSearchQuestion,
  type SearchReadyResponse,
} from '@/api/search'
import type * as SearchApi from '@/api/search'
import { useAuthStore } from '@/common/stores/auth-store'

import { useSearchSessionStore } from '../stores/search-session-store'
import LiveSearchResultView, {
  type GraphTurnProps,
  type PersonDetailProps,
} from './LiveSearchResultView'

vi.mock('@/api/search', async (original) => ({
  ...(await original<typeof SearchApi>()),
  sendSearchQuestion: vi.fn(),
  refineSearch: vi.fn(),
  getSearchExamples: vi.fn(),
}))

const HISTORY = 'history-1'
const nobody: SearchReadyResponse = {
  status: 'ready',
  sessionId: 's-1',
  shape: { type: 'find' },
  total: 0,
  rows: [],
  historyId: HISTORY,
  conditions: [
    { key: '0.client', label: 'SKT', total: 0 },
    { key: '0.tech', label: 'Kafka', total: 3 },
  ],
}
const people: SearchReadyResponse = {
  status: 'ready',
  sessionId: 's-2',
  shape: { type: 'find' },
  total: 1,
  rows: [{ personId: 'V0001', personName: '가상일' }],
  historyId: HISTORY,
  conditions: [],
  question: 'Kafka 조건 빼기',
}

/** 저장소의 세션을 그대로 보여 주는 화면 (SearchResultPage가 하는 일) */
function Page(props: Partial<Parameters<typeof LiveSearchResultView>[0]>) {
  const session = useSearchSessionStore((state) => state.sessions[HISTORY])
  return createElement(LiveSearchResultView, { session, ...props })
}

describe('LiveSearchResultView 버튼으로 다시 검색', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const { sessionVersion } = useAuthStore.getState()
    useSearchSessionStore
      .getState()
      .setInitialTurn(
        HISTORY,
        HISTORY,
        { question: 'SKT에서 Kafka 쓴 사람', askedAt: '2026-12-23T00:00:00Z', response: nobody },
        sessionVersion,
      )
  })
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  async function show(props = {}) {
    const host = document.createElement('div')
    document.body.append(host)
    await act(() =>
      createRoot(host).render(
        createElement(
          QueryClientProvider,
          { client: new QueryClient() },
          createElement(MemoryRouter, null, createElement(Page, props)),
        ),
      ),
    )
    const button = (text: string) =>
      [...host.querySelectorAll('button')].find((el) => el.textContent.includes(text))
    return { host, button }
  }

  it('0명이면 사람이 많이 나오는 조건부터 보여 주고, 누르면 그 조건을 뺀 결과가 다음 단계로 붙는다', async () => {
    vi.mocked(refineSearch).mockResolvedValue(people)
    const { host, button } = await show()
    const labels = [...host.querySelectorAll('li')].map((el) => el.textContent)
    expect(labels).toEqual(['Kafka 빼고 보기3명', 'SKT 빼고 보기0명'])

    await act(() => button('Kafka')!.click())
    expect(vi.mocked(refineSearch).mock.calls[0][0]).toEqual({
      sessionId: 's-1',
      remove: '0.tech',
    })
    expect(sendSearchQuestion).not.toHaveBeenCalled()
    expect(host.querySelector('h1')?.textContent).toBe('Kafka 조건 빼기')
    expect(host.textContent).toContain('가상일')
    expect(useSearchSessionStore.getState().sessions[HISTORY].turns).toHaveLength(2)
    expect(host.querySelector('li')).toBeNull()
    expect(document.activeElement).toBe(host.querySelector('h1'))
  })

  it('조건이 하나만 안 맞는 사람은 그 조건 아래에 보이고, 누르면 상세를 연다', async () => {
    const near = [
      {
        personId: 'V0101',
        personName: '나상일',
        missing: '0.client',
        reasons: ['Kafka 12개월, 마지막 2020-02'],
        weak: null,
        busy: '2027-01까지 투입 예정',
      },
    ]
    const session = useSearchSessionStore.getState().sessions[HISTORY]
    const turns = [{ ...session.turns[0], response: { ...nobody, near } }]
    const PersonDetail = ({ person }: PersonDetailProps) =>
      person && createElement('p', { role: 'dialog' }, person.personName)
    const { host, button } = await show({ session: { ...session, turns }, PersonDetail })
    // 보여 줄 사람이 있는 조건이 인원이 적어도 앞에 옴
    const items = [...host.querySelectorAll('section section > ul > li')]
    expect(items.map((el) => el.querySelector('button')?.textContent)).toEqual([
      'SKT 빼고 보기0명',
      'Kafka 빼고 보기3명',
    ])
    expect(items[0].textContent).toContain('Kafka 12개월, 마지막 2020-02')
    expect(items[0].textContent).toContain('2027-01까지 투입 예정')
    await act(() => button('나상일')!.click())
    expect(host.querySelector('[role=dialog]')?.textContent).toBe('나상일')
    expect(refineSearch).not.toHaveBeenCalled()
  })

  it('세기가 0명이면 하나만 안 맞는 사람이 아니라 아무도 없다고 적는다', async () => {
    const count = { ...nobody, shape: { type: 'count' as const }, total: 1, rows: [{ count: 0 }] }
    const session = useSearchSessionStore.getState().sessions[HISTORY]
    const { host } = await show({
      session: { ...session, turns: [{ ...session.turns[0], response: count }] },
    })
    const box = host.querySelector('section[aria-label="조건 풀어 보기"]')!
    expect(box.textContent).toContain('조건을 모두 만족하는 사람이 없어요')
    expect(box.textContent).not.toContain('하나만 안 맞는 사람')
  })

  it('답을 기다리는 동안에는 다른 버튼을 누를 수 없다', async () => {
    let answer!: (response: SearchReadyResponse) => void
    vi.mocked(refineSearch).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { button } = await show()
    await act(() => button('Kafka')!.click())
    expect(button('SKT 빼고 보기')!.disabled).toBe(true)
    await act(() => button('SKT 빼고 보기')!.click())
    expect(refineSearch).toHaveBeenCalledTimes(1)
    await act(async () => answer(people))
    expect(useSearchSessionStore.getState().sessions[HISTORY].turns).toHaveLength(2)
  })

  it('넓히는 조건은 빼지 않고 상위 분류로 본다고 적는다', async () => {
    const conditions = [{ key: '0.wider', label: 'SKT', broader: '통신', total: 4 }]
    const session = useSearchSessionStore.getState().sessions[HISTORY]
    const turns = [{ ...session.turns[0], response: { ...nobody, conditions } }]
    vi.mocked(refineSearch).mockResolvedValue(people)
    const { button } = await show({ session: { ...session, turns } })
    await act(() => button('SKT 대신 통신 전체로 보기')!.click())
    expect(vi.mocked(refineSearch).mock.calls[0][0]).toEqual({
      sessionId: 's-1',
      remove: '0.wider',
    })
  })

  it('그래프 화면의 정렬 버튼도 같은 길로 다시 검색해 다음 단계로 붙는다', async () => {
    vi.mocked(refineSearch).mockResolvedValue({ ...people, question: '이름순으로 보기' })
    const GraphTurn = ({ turn, onRefine, refineDisabled }: GraphTurnProps) =>
      createElement(
        'button',
        {
          disabled: refineDisabled,
          onClick: () => onRefine({ order: 'name' }, '이름순으로 보기'),
        },
        `그래프 ${turn.question}`,
      )
    const { button } = await show({ hasGraph: () => true, GraphTurn })
    await act(() => button('그래프 SKT에서 Kafka 쓴 사람')!.click())
    expect(vi.mocked(refineSearch).mock.calls[0][0]).toEqual({ sessionId: 's-1', order: 'name' })
    expect(button('그래프 이름순으로 보기')!.disabled).toBe(false)
    expect(useSearchSessionStore.getState().sessions[HISTORY].turns).toHaveLength(2)
  })

  it('마지막 단계가 아니면 빼고 볼 수 없다', async () => {
    const { button } = await show({ followUpBlocked: '마지막 단계에서 이어서 물어보세요' })
    expect(button('Kafka')!.disabled).toBe(true)
  })

  it('저장된 단계를 골라 온 화면이면 제목으로, 처음 여는 화면이면 포커스를 옮기지 않는다', async () => {
    await show()
    expect(document.activeElement).toBe(document.body)
    const { host } = await show({ cameFromStep: true })
    expect(document.activeElement).toBe(host.querySelector('h1'))
  })

  it('세션이 끝났으면 더 빼 볼 수 없다', async () => {
    vi.mocked(refineSearch).mockRejectedValue(
      new AxiosError('', '404', undefined, undefined, {
        status: 404,
        data: { isSuccess: false, code: 'SEARCH4041', message: '끝난 검색', result: null },
      } as AxiosResponse),
    )
    const { host, button } = await show()
    expect(document.activeElement).toBe(document.body)
    await act(() => button('Kafka')!.click())
    expect(host.querySelector('[role=alert]')?.textContent).toContain('만료')
    expect(button('Kafka')!.disabled).toBe(true)
  })

  it('뺄 조건이 없는 0명과 예전 서버 응답은 지금처럼 보인다', async () => {
    const session = useSearchSessionStore.getState().sessions[HISTORY]
    for (const conditions of [[], null, undefined]) {
      const turns = [{ ...session.turns[0], response: { ...nobody, conditions } }]
      const { host } = await show({ session: { ...session, turns } })
      expect(host.textContent).toContain('조건에 맞는 결과가 없어요.')
    }
  })

  it('이어 물은 질문이 끝나면 사유에 맞는 안내와 이어 묻는 예시를 보여 준다', async () => {
    vi.mocked(sendSearchQuestion).mockResolvedValue({
      status: 'end',
      reason: 'no_data',
      guide: '거주지 정보는 데이터에 없어요.',
    })
    vi.mocked(getSearchExamples).mockResolvedValue(['PM 해 본 사람'])
    const { host, button } = await show()
    const input = host.querySelector('textarea')!
    const type = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
    await act(() => {
      type.call(input, '서울 사는 사람')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(() => input.form!.requestSubmit())
    // 예시 질문을 받을 때까지
    await act(() => new Promise((resolve) => setTimeout(resolve)))
    expect(host.textContent).toContain('거주지 정보는 데이터에 없어요.')
    await act(() => button('그중 PM 해 본 사람')!.click())
    expect(vi.mocked(sendSearchQuestion).mock.calls[1][0]).toEqual({
      question: '그중 PM 해 본 사람',
      previousSessionId: 's-1',
    })
  })
})
