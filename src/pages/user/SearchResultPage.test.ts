import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from '@/api/client'
import type { ReplayStep } from '@/api/search'
import { useHistoryStore } from '@/features/history'
import { useSearchSessionStore } from '@/features/search'

import SearchResultPage from './SearchResultPage'

// 배치 엔진이 jsdom에서 안 돌아서 그래프 그림만 뺌
vi.mock('@/features/graph/components/canvas/ResultGraphCanvas', () => ({ default: () => null }))

const id = 'a0000000-0000-4000-8000-000000000001'

/** 질문 기록 하나를 가진 가짜 서버. 단계마다 결과 인원은 단계 번호 × 10 */
class FakeServer {
  steps: ReplayStep[] = [
    { step: 1, parentStep: null, question: '예전 질문', replayable: false },
    { step: 2, parentStep: 1, question: '두 번째 질문', replayable: true, resultCount: 20 },
    { step: 3, parentStep: 2, question: '마지막 질문', replayable: true, resultCount: 30 },
  ]
  /** 지금 그래프로 다시 만들 수 없는 단계 (목록에는 열 수 있다고 나옴) */
  broken = new Set<number>()
  offline = false
  /** 앞 단계 번호를 모르고 마지막 단계에만 이어 붙이던 서버 */
  old = false
  /** 연 순서대로 단계 번호 (마지막 단계 열기는 null) */
  opened: (number | null)[] = []
  asked: unknown[] = []
  /** 30분이 지나 끝난 세션 */
  expired = new Set<string>()
  /** 단계마다 연 횟수 */
  private times = new Map<number, number>()

  /** 두 사람을 찾은 그래프 결과로 답함 */
  graph = false
  private people() {
    const people = ['V1', 'V2'].map((personId) => ({ personId, name: `이름 ${personId}` }))
    const attrs = {
      startYm: null,
      hireYm: null,
      careerYears: 5,
      projectCount: 1,
      colleagueCount: 0,
      topSkills: [],
    }
    return {
      shape: { type: 'find' },
      total: 2,
      rows: people.map(({ personId, name }) => ({ personId, personName: name })),
      people,
      evidence: {
        nodes: people.map(({ personId, name }) => ({ id: personId, kind: 'person', name, attrs })),
        edges: [],
        paths: {},
      },
      orders: [
        { key: 'default', label: '추천순', selected: true },
        { key: 'name', label: '이름순', selected: false },
      ],
    }
  }

  private ready(step: number, extra: object) {
    const steps = this.old
      ? this.steps.map(({ parentStep: _, ...one }) => one)
      : structuredClone(this.steps)
    return {
      data: {
        isSuccess: true,
        code: 'COMMON200',
        message: 'ok',
        result: {
          status: 'ready',
          historyId: id,
          shape: { type: 'count' },
          total: 1,
          rows: [{ count: step * 10 }],
          selectedStep: step,
          canFollowUp: !this.old || step === this.steps.length,
          steps,
          ...(this.graph && this.people()),
          ...extra,
        },
      },
    }
  }

  open(step?: number) {
    this.opened.push(step ?? null)
    if (this.offline) throw new Error('network offline')
    const selected = step ?? this.steps.length
    const times = this.times.get(selected) ?? 0
    this.times.set(selected, times + 1)
    if (this.broken.has(selected)) {
      throw Object.assign(new Error('SEARCH4091'), {
        isAxiosError: true,
        response: {
          status: 409,
          data: {
            isSuccess: false,
            code: 'SEARCH4091',
            message: '다시 열 수 없음',
            result: {
              selectedStep: selected,
              steps: this.steps.map((one) =>
                one.step === selected ? { ...one, replayable: false } : one,
              ),
            },
          },
        },
      })
    }
    return this.ready(selected, {
      // 열 때마다 새 세션. 두 번째부터는 뒤에 +가 붙음
      sessionId: `opened-${selected}${'+'.repeat(times)}`,
      questions: this.steps.slice(0, selected).map(({ question }) => question),
    })
  }

  /** 이어 묻기. 세션 이름 끝의 번호가 이어 물은 단계 */
  ask(body: { question: string; previousSessionId: string }) {
    this.asked.push(body)
    if (this.expired.has(body.previousSessionId)) {
      throw Object.assign(new Error('SEARCH4041'), {
        isAxiosError: true,
        response: {
          status: 404,
          data: { isSuccess: false, code: 'SEARCH4041', message: '끝난 검색', result: null },
        },
      })
    }
    const parentStep = parseInt(body.previousSessionId.split('-')[1])
    // 그 자리에서 했던 질문이면 원래 단계
    const same = (one: (typeof this.steps)[number]) =>
      one.question === body.question && one.parentStep === parentStep
    if (!this.steps.some(same)) this.add(body.question, parentStep)
    const { step } = this.steps.find(same)!
    if (this.offline) throw new Error('network offline')
    return this.ready(step, { sessionId: `asked-${step}-${this.asked.length}` })
  }

  add(question: string, parentStep: number) {
    const step = this.steps.length + 1
    this.steps.push({ step, parentStep, question, replayable: true, resultCount: step * 10 })
  }
}

describe('SearchResultPage 질문 단계', () => {
  let server: FakeServer
  let close: (() => void) | undefined

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    server = new FakeServer()
    vi.spyOn(apiClient, 'get').mockImplementation((path, config) => {
      if (!path.endsWith('/result')) return Promise.reject(new Error(`안 쓰는 경로 ${path}`))
      const params = config?.params as { step?: number } | undefined
      return Promise.resolve().then(() => server.open(params?.step))
    })
    vi.spyOn(apiClient, 'post').mockImplementation((path, body) =>
      Promise.resolve().then(() =>
        server.ask(
          path.endsWith('/refine')
            ? {
                question: '이름순으로 보기',
                previousSessionId: (body as { sessionId: string }).sessionId,
              }
            : (body as { question: string; previousSessionId: string }),
        ),
      ),
    )
  })
  afterEach(() => {
    close?.()
    close = undefined
    useSearchSessionStore.setState({ sessions: {} })
    useHistoryStore.setState({ records: [] })
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  /** 기록 화면을 엶 (사이드바에서 누른 것과 같음) */
  async function open() {
    const client = new QueryClient()
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    const router = createMemoryRouter(
      [{ path: '/search/:questionId', Component: SearchResultPage }],
      { initialEntries: [`/search/${id}`] },
    )
    await act(() =>
      root.render(
        createElement(QueryClientProvider, { client }, createElement(RouterProvider, { router })),
      ),
    )
    close = () => {
      act(() => root.unmount())
      router.dispose()
      host.remove()
      client.clear()
    }
    const button = (label: string) =>
      [...host.querySelectorAll('button')].find((el) => el.textContent.startsWith(label))
    const settle = () => act(() => new Promise((resolve) => setTimeout(resolve)))
    await settle()
    const input = () => host.querySelector('textarea')
    return {
      host,
      button,
      input,
      title: () => host.querySelector('h1')?.textContent,
      /** 단계 탭에 보이는 순서 */
      tabs: () =>
        [...host.querySelectorAll('button')]
          .map((el) => el.textContent)
          .filter((text) => /^(↳ )?\d+\. /.test(text)),
      click: async (label: string) => {
        await act(() => button(label)!.click())
        await settle()
      },
      ask: async (question: string) => {
        await act(() => {
          const { set } = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!
          set!.call(input(), question)
          input()!.dispatchEvent(new Event('input', { bubbles: true }))
        })
        await act(() => input()!.form!.requestSubmit())
        await settle()
      },
    }
  }

  it('지난 단계를 열어 이어 물으면 그 단계에서 갈라진 질문으로 붙는다', async () => {
    const page = await open()
    expect(page.title()).toBe('마지막 질문')
    expect(page.button('1. 예전 질문')!.disabled).toBe(true)

    await page.click('2. 두 번째 질문')
    expect(page.title()).toBe('두 번째 질문')
    expect(page.button('2. 두 번째 질문')!.getAttribute('aria-current')).toBe('true')
    expect(page.input()!.disabled).toBe(false)

    await page.ask('다르게 묻기')
    expect(server.asked).toEqual([{ question: '다르게 묻기', previousSessionId: 'opened-2' }])
    expect(page.title()).toBe('다르게 묻기')
    expect(page.tabs()).toEqual([
      '1. 예전 질문',
      '2. 두 번째 질문',
      '3. 마지막 질문',
      '↳ 4. 다르게 묻기',
    ])
    await page.ask('갈래에서 한 번 더')
    expect(server.asked.at(-1)).toMatchObject({ previousSessionId: 'asked-4-1' })
    expect(page.tabs().at(-1)).toBe('5. 갈래에서 한 번 더')

    // 이 화면에서 본 결과는 다시 받지 않음
    await page.click('3. 마지막 질문')
    await page.click('2. 두 번째 질문')
    expect(page.title()).toBe('두 번째 질문')
    expect(server.opened).toEqual([null, 2])
  })

  it('비교에 담은 사람은 정렬을 바꾸거나 앞 질문으로 가도 그대로 있다', async () => {
    server.graph = true
    const page = await open()
    const check = (personId: string) =>
      page.host.querySelector<HTMLInputElement>(`[aria-label="이름 ${personId} 비교에 담기"]`)!
    await act(() => check('V2').click())
    await act(() => check('V1').click())
    const added = () =>
      [...page.host.querySelectorAll('section[aria-label="비교할 인물"] li')].map(
        (el) => el.textContent,
      )
    expect(added()).toEqual(['이름 V2', '이름 V1'])
    await page.click('이름순')
    expect(page.title()).toBe('이름순으로 보기')
    expect(added()).toEqual(['이름 V2', '이름 V1'])
    await page.click('뒤로')
    expect(page.title()).toBe('마지막 질문')
    expect(added()).toEqual(['이름 V2', '이름 V1'])
    expect(check('V1').checked).toBe(true)
  })

  it('답을 못 받아 다시 보내도 질문 기록에는 한 번만 나온다', async () => {
    const page = await open()
    server.offline = true
    await page.ask('넷째')
    expect(page.host.querySelector('[role=alert]')).not.toBeNull()
    server.offline = false
    await page.ask('넷째')
    expect(server.asked).toHaveLength(2)
    expect(page.title()).toBe('넷째')
    expect(page.tabs()).toEqual(['1. 예전 질문', '2. 두 번째 질문', '3. 마지막 질문', '4. 넷째'])
  })

  it('지난 단계에서 했던 질문을 다시 하면 그 단계로 가고 목록은 그대로다', async () => {
    const page = await open()
    await page.ask('넷째')
    await page.ask('다섯째')
    const tabs = page.tabs()
    useHistoryStore.setState({ records: [] })
    await page.click('3. 마지막 질문')
    await page.ask('넷째')
    expect(page.title()).toBe('넷째')
    expect(page.tabs()).toEqual(tabs)
    // 사이드바 인원과 순서는 마지막 단계(다섯째) 것이라 안 바꿈
    expect(useHistoryStore.getState().records).toEqual([])
    const { turns } = useSearchSessionStore.getState().sessions[id]
    expect(turns.map(({ step }) => step)).toEqual([3, 5, 4])
    // 새 결과의 세션으로 이어 물음
    await page.ask('갈래')
    expect(server.asked.at(-1)).toMatchObject({ previousSessionId: 'asked-4-3' })
    expect(server.steps.at(-1)).toMatchObject({ step: 6, parentStep: 4 })
  })

  it('다른 화면에 갔다 오면 마지막에 물은 결과를 그대로 보여 준다', async () => {
    const first = await open()
    await first.ask('넷째')
    await first.click('2. 두 번째 질문')
    await first.ask('다르게 묻기')
    close!()
    const again = await open()
    expect(again.title()).toBe('다르게 묻기')
    expect(again.tabs()).toHaveLength(5)
    // 이어 묻느라 다시 연 지난 단계의 결과도 남아 있음
    await again.click('2. 두 번째 질문')
    expect(again.title()).toBe('두 번째 질문')
    expect(server.opened).toEqual([null, 2])
  })

  it('다른 탭에서 그사이 물은 단계도 다음 답과 함께 목록에 나오고 열 수 있다', async () => {
    const page = await open()
    server.add('다른 탭 질문', 3)
    await page.ask('이 탭 질문')
    expect(page.title()).toBe('이 탭 질문')
    expect(page.tabs().slice(2)).toEqual(['3. 마지막 질문', '4. 다른 탭 질문', '↳ 5. 이 탭 질문'])
    await page.click('4. 다른 탭 질문')
    expect(page.title()).toBe('다른 탭 질문')
    expect(server.opened).toEqual([null, 4])
  })

  it('마지막 단계를 다시 만들 수 없으면 다른 단계를 열어 거기서 이어 묻는다', async () => {
    server.broken.add(3)
    const page = await open()
    expect(page.host.textContent).toContain('열 수 있는 다른 단계를 선택할 수 있어요')
    expect(page.button('보던 결과로 돌아가기')).toBeUndefined()
    await page.click('2. 두 번째 질문')
    expect(page.title()).toBe('두 번째 질문')
    // 목록에는 열 수 있다고 나와도 한 번 실패한 단계는 다시 못 고름
    expect(page.button('3. 마지막 질문')!.disabled).toBe(true)
    await page.ask('다르게 묻기')
    expect(page.title()).toBe('다르게 묻기')
    expect(page.button('3. 마지막 질문')!.disabled).toBe(true)
  })

  it('한참 뒤 지난 단계로 돌아가 물어도 그 단계에서 갈라진 질문으로 붙는다', async () => {
    const page = await open()
    await page.ask('넷째')
    await page.ask('다섯째')
    server.expired.add('opened-3')
    await page.click('3. 마지막 질문')
    await page.ask('다르게 묻기')
    expect(page.title()).toBe('다르게 묻기')
    expect(page.host.querySelector('[role=alert]')).toBeNull()
    expect(server.steps.at(-1)).toMatchObject({ step: 6, parentStep: 3 })
    expect(server.opened).toEqual([null, 3])
  })

  it('단계를 못 받아 오면 보던 결과로 돌아가거나 다시 불러올 수 있다', async () => {
    server.add('넷째', 3)
    const page = await open()
    await page.click('3. 마지막 질문')
    server.offline = true
    await page.click('2. 두 번째 질문')
    expect(page.button('다시 불러오기')).toBeDefined()
    // 마지막 단계(넷째)가 아니라 보던 3단계로
    await page.click('보던 결과로 돌아가기')
    expect(page.title()).toBe('마지막 질문')
    // 다시 고르면 새로 받아 봄
    await page.click('2. 두 번째 질문')
    expect(page.button('다시 불러오기')).toBeDefined()
    server.offline = false
    await page.click('다시 불러오기')
    expect(page.title()).toBe('두 번째 질문')
    expect(server.opened).toEqual([null, 3, 2, 2, 2])
  })

  it('고른 단계가 아닌 결과를 주면 보여 주지 않는다', async () => {
    const page = await open()
    const { open: reopen } = server
    server.open = () => reopen.call(server)
    await page.click('2. 두 번째 질문')
    expect(page.title()).not.toBe('마지막 질문')
    expect(page.button('다시 불러오기')).toBeDefined()
  })

  it('배포 전 서버면 지난 단계에서는 이어 물을 수 없다고 알려 준다', async () => {
    server.old = true
    const page = await open()
    expect(page.input()!.disabled).toBe(false)
    await page.click('2. 두 번째 질문')
    expect(page.input()!.disabled).toBe(true)
    expect(page.host.textContent).toContain('마지막 질문의 결과에서 이어서 물어보세요')
    expect(page.tabs()).toEqual(['1. 예전 질문', '2. 두 번째 질문', '3. 마지막 질문'])
  })
})
