import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { AxiosError, type AxiosResponse } from 'axios'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  getSearchExamples,
  refineSearch,
  reopenSearchHistory,
  sendSearchQuestion,
  type SearchReadyResponse,
} from '@/api/search'
import type * as SearchApi from '@/api/search'
import { useAuthStore } from '@/common/stores/auth-store'

import { useSearchSessionStore, type SearchTurn } from '../stores/search-session-store'
import LiveSearchResultView, {
  type GraphTurnProps,
  type PersonDetailProps,
} from './LiveSearchResultView'

vi.mock('@/api/search', async (original) => ({
  ...(await original<typeof SearchApi>()),
  sendSearchQuestion: vi.fn(),
  refineSearch: vi.fn(),
  reopenSearchHistory: vi.fn(),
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

/** 지금 주소 */
function Path() {
  return createElement('p', { id: 'path' }, useLocation().pathname)
}

/** 입력창에 적고 보냄 */
async function typeAndSend(host: HTMLElement, text: string) {
  const input = host.querySelector('textarea')!
  const type = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
  await act(() => {
    type.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(() => input.form!.requestSubmit())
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
          createElement(MemoryRouter, null, createElement(Page, props), createElement(Path)),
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
    expect(items[0].textContent).toContain('나상일투입 중')
    expect(items[0].textContent).toContain('2027-01까지 투입 중')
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

  /** 1단계에서 이어 물은 결과까지 있는 검색 */
  function twoTurns() {
    const session = useSearchSessionStore.getState().sessions[HISTORY]
    const steps = [
      { step: 1, parentStep: null, question: '첫 질문', replayable: true },
      { step: 2, parentStep: 1, question: 'Kafka 조건 빼기', replayable: true },
    ]
    return {
      ...session,
      steps,
      turns: [
        { ...session.turns[0], step: 1, response: nobody },
        { question: 'Kafka 조건 빼기', askedAt: '2026-12-23T00:01:00Z', step: 2, response: people },
      ],
    }
  }

  it('지난 결과에서 버튼을 누르면 그 결과의 세션으로 다시 검색해 갈래로 붙는다', async () => {
    useSearchSessionStore.setState({ sessions: { [HISTORY]: twoTurns() } })
    const steps = [
      ...twoTurns().steps,
      { step: 3, parentStep: 1, question: 'SKT 조건 빼기', replayable: true },
    ]
    vi.mocked(refineSearch).mockResolvedValue({
      ...people,
      sessionId: 's-3',
      question: 'SKT 조건 빼기',
      steps,
      selectedStep: 3,
    })
    const { host, button } = await show()
    await act(() => button('1. SKT에서')!.click())
    await act(() => button('SKT 빼고 보기')!.click())
    expect(vi.mocked(refineSearch).mock.calls[0][0]).toEqual({
      sessionId: 's-1',
      remove: '0.client',
    })
    expect(host.querySelector('h1')?.textContent).toBe('SKT 조건 빼기')
    expect(button('↳ 3. SKT 조건 빼기')!.title).toBe('‘SKT에서 Kafka 쓴 사람’에서 갈라진 질문')
  })

  it('지난 결과에서 고른 기간은 거기서 이어 물은 질문으로 넘어가고, 뒤로 가면 그 결과다', async () => {
    useSearchSessionStore.setState({ sessions: { [HISTORY]: twoTurns() } })
    vi.mocked(sendSearchQuestion).mockResolvedValue({ ...people, sessionId: 's-3', question: null })
    const period = { from: '2024-01', to: '2024-12' }
    const seen: unknown[] = []
    const GraphTurn = (props: GraphTurnProps) => {
      const { turn, turnHistory, initialPeriod, onPeriodChange, onAsk } = props
      seen.push([turn.response.sessionId, initialPeriod ?? null])
      const back = () => turnHistory.previous !== null && turnHistory.onPick(turnHistory.previous)
      return createElement(
        'div',
        null,
        createElement('p', { id: 'now' }, turn.question),
        createElement('button', { onClick: () => onPeriodChange(period) }, '기간'),
        createElement('button', { onClick: () => onAsk('다르게 묻기') }, '묻기'),
        createElement('button', { onClick: back }, '뒤로'),
      )
    }
    const { host, button } = await show({ hasGraph: () => true, GraphTurn })
    const now = () => host.querySelector('#now')?.textContent
    await act(() => button('뒤로')!.click())
    expect(now()).toBe('SKT에서 Kafka 쓴 사람')
    await act(() => button('기간')!.click())
    await act(() => button('묻기')!.click())
    expect(vi.mocked(sendSearchQuestion).mock.calls[0][0]).toEqual({
      question: '다르게 묻기',
      previousSessionId: 's-1',
    })
    expect(now()).toBe('다르게 묻기')
    expect(seen.at(-1)).toEqual(['s-3', period])
    // 앞줄(2단계)이 아니라 이어 물은 질문으로
    await act(() => button('뒤로')!.click())
    expect(now()).toBe('SKT에서 Kafka 쓴 사람')
  })

  it('기록 저장에 실패한 답은 번호 없이 이어 물은 질문 아래에 보인다', async () => {
    vi.mocked(refineSearch).mockResolvedValue({ ...people, historyId: undefined })
    const session = useSearchSessionStore.getState().sessions[HISTORY]
    expect(session.turns[0].step).toBe(1)
    let entries: GraphTurnProps['turnHistory']['entries'] = []
    const GraphTurn = ({ turnHistory }: GraphTurnProps) => {
      entries = turnHistory.entries
      return null
    }
    const { button } = await show({
      hasGraph: (turn: SearchTurn) => turn.response.sessionId === 's-2',
      GraphTurn,
    })
    await act(() => button('Kafka')!.click())
    expect(entries.map(({ number, question }) => [number, question])).toEqual([
      [1, 'SKT에서 Kafka 쓴 사람'],
      [null, 'Kafka 조건 빼기'],
    ])
    expect(entries[1].summary).toContain('기록에 저장되지 않음')
  })

  it('배포 전 서버의 지난 결과에서는 이어 물을 수 없다', async () => {
    const session = twoTurns()
    const [first, second] = session.turns
    const steps = session.steps.map((step) => ({ ...step, parentStep: undefined }))
    // 1단계를 나중에 열어서 배열 끝에 있어도 마지막 단계는 2단계
    useSearchSessionStore.setState({
      sessions: { [HISTORY]: { ...session, steps, turns: [second, first] } },
    })
    const { host, button } = await show()
    expect(button('Kafka 빼고 보기')!.disabled).toBe(true)
    await act(() => button('2. Kafka 조건 빼기')!.click())
    expect(host.querySelector('textarea')!.disabled).toBe(false)
  })

  it('갈라진 단계의 기간은 줄 번호가 아니라 단계 번호로 묻고, 그 기간 결과에서 이어 묻는다', async () => {
    const session = twoTurns()
    const steps = [
      ...session.steps,
      { step: 3, parentStep: 1, question: '다르게', replayable: true },
      { step: 4, parentStep: 2, question: 'Kafka에서 더', replayable: true },
    ]
    const third = { question: '다르게', askedAt: '2026-12-23T00:02:00Z', step: 3 }
    const response = { ...people, sessionId: 's-3' }
    useSearchSessionStore.setState({
      sessions: {
        [HISTORY]: { ...session, steps, turns: [...session.turns, { ...third, response }] },
      },
    })
    vi.mocked(sendSearchQuestion).mockResolvedValue({ ...people, sessionId: 's-5' })
    let source: GraphTurnProps['periodSource']
    const GraphTurn = ({ periodSource, onSessionChange, onAsk }: GraphTurnProps) => {
      source = periodSource
      return createElement(
        'div',
        null,
        createElement('button', { onClick: () => onSessionChange('s-period') }, '기간 고름'),
        createElement('button', { onClick: () => onAsk('그중 PM') }, '묻기'),
      )
    }
    const { button } = await show({ hasGraph: () => true, GraphTurn })
    // 1 → 2 → 4 다음 줄이 3단계
    expect(source).toEqual({ historyId: HISTORY, step: 3 })
    await act(() => button('기간 고름')!.click())
    await act(() => button('묻기')!.click())
    expect(vi.mocked(sendSearchQuestion).mock.calls[0][0].previousSessionId).toBe('s-period')
  })

  it('저장된 단계를 골라 온 화면이면 제목으로, 처음 여는 화면이면 포커스를 옮기지 않는다', async () => {
    await show()
    expect(document.activeElement).toBe(document.body)
    const { host } = await show({ cameFromStep: true })
    expect(document.activeElement).toBe(host.querySelector('h1'))
  })

  const failure = (status: number, code: string, result: unknown = null) =>
    new AxiosError('', String(status), undefined, undefined, {
      status,
      data: { isSuccess: false, code, message: '실패 안내', result },
    } as AxiosResponse)

  it('세션이 끝난 단계는 다시 열어 새 세션으로 한 번 더 보낸다', async () => {
    vi.mocked(refineSearch)
      .mockRejectedValueOnce(failure(404, 'SEARCH4041'))
      .mockResolvedValueOnce(people)
    vi.mocked(reopenSearchHistory).mockResolvedValue({ ...nobody, sessionId: 's-again' })
    const { host, button } = await show()
    await act(() => button('Kafka')!.click())
    expect(vi.mocked(reopenSearchHistory).mock.calls[0].slice(0, 1)).toEqual([HISTORY])
    expect(vi.mocked(reopenSearchHistory).mock.calls[0][2]).toBe(1)
    expect(vi.mocked(refineSearch).mock.calls.map(([body]) => body)).toEqual([
      { sessionId: 's-1', remove: '0.tech' },
      { sessionId: 's-again', remove: '0.tech' },
    ])
    expect(host.querySelector('h1')?.textContent).toBe('Kafka 조건 빼기')
    expect(host.querySelector('[role=alert]')).toBeNull()
  })

  it('다시 여는 중에 연결이 끊기면 만료라고 하지 않고 그 오류를 알린다', async () => {
    vi.mocked(refineSearch).mockRejectedValue(failure(404, 'SEARCH4041'))
    vi.mocked(reopenSearchHistory).mockRejectedValue(failure(502, 'SEARCH5021'))
    const { host, button } = await show()
    await act(() => button('Kafka')!.click())
    expect(host.querySelector('[role=alert]')?.textContent).toBe('실패 안내')
    expect(button('Kafka')!.disabled).toBe(false)
  })

  it('다시 열 수도 없으면 버튼을 막고, 물으면 새 검색으로 옮겨 간다', async () => {
    vi.mocked(refineSearch).mockRejectedValue(failure(404, 'SEARCH4041'))
    const steps = [{ step: 1, question: '첫 질문', replayable: false }]
    vi.mocked(reopenSearchHistory).mockRejectedValue(
      failure(409, 'SEARCH4091', { selectedStep: 1, steps }),
    )
    const { host, button } = await show()
    expect(document.activeElement).toBe(document.body)
    await act(() => button('Kafka')!.click())
    expect(host.querySelector('[role=alert]')?.textContent).toContain('만료')
    expect(button('Kafka')!.disabled).toBe(true)

    vi.mocked(sendSearchQuestion).mockResolvedValue({ ...people, historyId: 'history-2' })
    await typeAndSend(host, '그중 PM')
    expect(vi.mocked(sendSearchQuestion).mock.calls[0][0]).toEqual({
      question: '그중 PM',
      previousSessionId: null,
    })
    expect(host.querySelector('#path')?.textContent).toBe('/search/history-2')
    expect(useSearchSessionStore.getState().sessions[HISTORY].turns).toHaveLength(1)
  })

  it('서버가 다른 기록에 저장했으면 그 기록으로 옮겨 간다', async () => {
    vi.mocked(sendSearchQuestion).mockResolvedValue({ ...people, historyId: 'history-3' })
    const { host } = await show()
    await typeAndSend(host, '그중 PM')
    expect(host.querySelector('#path')?.textContent).toBe('/search/history-3')
    const { sessions } = useSearchSessionStore.getState()
    expect(sessions[HISTORY].turns).toHaveLength(1)
    expect(sessions['history-3'].turns.map(({ question, step }) => [question, step])).toEqual([
      ['Kafka 조건 빼기', 1],
    ])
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
    await typeAndSend(host, '서울 사는 사람')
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
