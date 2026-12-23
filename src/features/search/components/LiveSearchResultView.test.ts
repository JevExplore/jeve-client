import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { AxiosError, type AxiosResponse } from 'axios'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { removeSearchCondition, sendSearchQuestion, type SearchReadyResponse } from '@/api/search'
import type * as SearchApi from '@/api/search'
import { useAuthStore } from '@/common/stores/auth-store'

import { useSearchSessionStore } from '../stores/search-session-store'
import LiveSearchResultView from './LiveSearchResultView'

vi.mock('@/api/search', async (original) => ({
  ...(await original<typeof SearchApi>()),
  sendSearchQuestion: vi.fn(),
  removeSearchCondition: vi.fn(),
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

describe('LiveSearchResultView 조건 빼기', () => {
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
      createRoot(host).render(createElement(MemoryRouter, null, createElement(Page, props))),
    )
    const button = (text: string) =>
      [...host.querySelectorAll('button')].find((el) => el.textContent.includes(text))
    return { host, button }
  }

  it('0명이면 사람이 많이 나오는 조건부터 보여 주고, 누르면 그 조건을 뺀 결과가 다음 단계로 붙는다', async () => {
    vi.mocked(removeSearchCondition).mockResolvedValue(people)
    const { host, button } = await show()
    const labels = [...host.querySelectorAll('li')].map((el) => el.textContent)
    expect(labels).toEqual(['Kafka 빼고 보기3명', 'SKT 빼고 보기0명'])

    await act(() => button('Kafka')!.click())
    expect(vi.mocked(removeSearchCondition).mock.calls[0][0]).toEqual({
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
    vi.mocked(removeSearchCondition).mockRejectedValue(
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
    const session = useSearchSessionStore.getState().sessions[HISTORY]
    const turns = [{ ...session.turns[0], response: { ...nobody, followUps: ['서울 사는 사람'] } }]
    const { host, button } = await show({ session: { ...session, turns } })
    await act(() => button('서울 사는 사람')!.click())
    expect(host.textContent).toContain('거주지 정보는 데이터에 없어요.')
    await act(() => button('그중 PM 경험이 있는 사람')!.click())
    expect(vi.mocked(sendSearchQuestion).mock.calls[1][0]).toEqual({
      question: '그중 PM 경험이 있는 사람',
      previousSessionId: 's-1',
    })
  })
})
