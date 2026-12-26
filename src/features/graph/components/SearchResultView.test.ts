import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { type SearchResult } from '../types'
import SearchResultView, { type GraphView } from './SearchResultView'

const canvas = vi.hoisted(() => ({
  onCompare: (() => {}) as (person: { id: string; name: string }) => void,
}))
vi.mock('./canvas/ResultGraphCanvas', () => ({
  default: ({ onCompare }: typeof canvas) => {
    canvas.onCompare = onCompare
    return createElement('div', { 'data-testid': 'graph-canvas' })
  },
}))

vi.mock('./compare/ComparePeopleDialog', () => ({
  default: ({
    open,
    people,
    onOpenDetail,
  }: {
    open: boolean
    people: { id: string; name: string }[]
    onOpenDetail: (person: { id: string; name: string }) => void
  }) =>
    open
      ? createElement(
          'button',
          { 'data-testid': 'compare', type: 'button', onClick: () => onOpenDetail(people[0]) },
          people.map(({ name }) => name).join(),
        )
      : null,
}))

vi.mock('./detail/PersonDetailModal', () => ({
  default: ({
    personId,
    person,
    resultPeople = [],
    position,
    onClose,
  }: {
    personId: string | null
    person?: { name: string }
    resultPeople?: readonly string[]
    position?: { index: number; total: number; onMove: (step: 1 | -1) => void }
    onClose: () => void
  }) =>
    personId
      ? createElement(
          'div',
          {
            'data-testid': 'person-detail-modal',
            'data-person-id': personId,
            'data-person-name': person?.name,
            'data-result-people': resultPeople.join(),
            'data-position': position && `${position.index + 1}/${position.total}`,
          },
          createElement('button', { type: 'button', onClick: onClose }, '닫기'),
          createElement('button', {
            type: 'button',
            'data-testid': 'previous',
            onClick: () => position?.onMove(-1),
          }),
        )
      : null,
}))

const sampleResult: SearchResult = {
  sessionId: 'session-1',
  client: null,
  program: null,
  condition: { criteria: null, period: null },
  notes: [],
  personAnswer: true,
  people: [
    {
      id: 'V0001',
      name: '홍선희',
      years: 14,
      roles: ['PM'],
      phases: '',
      skills: ['Java'],
      projectCount: 2,
      colleagueCount: 1,
    },
    {
      id: 'V0002',
      name: '김민수',
      years: 7,
      roles: ['AA'],
      phases: '',
      skills: ['Spring'],
      projectCount: 1,
      colleagueCount: 1,
    },
  ],
  graph: {
    nodes: [
      {
        id: 'V0001',
        kind: 'person',
        name: '홍선희',
        attrs: {
          startYm: null,
          hireYm: null,
          careerYears: 14,
          projectCount: 2,
          colleagueCount: 1,
          topSkills: [{ id: 'S0001', name: 'Java' }],
        },
      },
      {
        id: 'V0002',
        kind: 'person',
        name: '김민수',
        attrs: {
          startYm: null,
          hireYm: null,
          careerYears: 7,
          projectCount: 1,
          colleagueCount: 1,
          topSkills: [{ id: 'S0002', name: 'Spring' }],
        },
      },
    ],
    edges: [],
  },
}

describe('SearchResultView 결과 인물 선택', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('처음 선택·다른 인물 선택 시 상세 모달을 열고, 이미 선택한 인물을 다시 클릭해도 상세를 연다', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const client = new QueryClient()
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)

    try {
      await act(() =>
        root.render(
          createElement(
            QueryClientProvider,
            { client },
            createElement(SearchResultView, {
              question: 'Java 개발자',
              askedAt: '2026-12-08T00:00:00Z',
              result: sampleResult,
            }),
          ),
        ),
      )

      // 결과 인물 탭으로 전환
      const peopleTab = [
        ...host.querySelectorAll<HTMLButtonElement>('#result-side-panel button'),
      ].find((el) => el.textContent?.includes('결과 인물'))
      expect(peopleTab).toBeDefined()
      await act(() => {
        peopleTab!.click()
      })

      const findPersonRow = (name: string) =>
        [...host.querySelectorAll<HTMLButtonElement>('ul[aria-label="결과 인물"] button')].find(
          (el) => el.textContent?.includes(name),
        )!

      const modal = () => host.querySelector('[data-testid="person-detail-modal"]')

      // 1. 처음 인물 클릭 → 선택되고 상세 모달 오픈
      await act(() => {
        findPersonRow('홍선희').click()
      })
      expect(findPersonRow('홍선희').getAttribute('aria-current')).toBe('true')
      expect(modal()?.getAttribute('data-person-id')).toBe('V0001')

      // 모달 닫아도 선택 상태는 유지됨
      await act(() => {
        modal()!.querySelector('button')!.click()
      })
      expect(modal()).toBeNull()
      expect(findPersonRow('홍선희').getAttribute('aria-current')).toBe('true')

      // 2. 인물을 선택한 상태에서 다른 인물 클릭 → 새 인물 선택 및 상세 모달 오픈
      await act(() => {
        findPersonRow('김민수').click()
      })
      expect(findPersonRow('홍선희').getAttribute('aria-current')).toBeNull()
      expect(findPersonRow('김민수').getAttribute('aria-current')).toBe('true')
      expect(modal()?.getAttribute('data-person-id')).toBe('V0002')

      // 모달 닫기
      await act(() => {
        modal()!.querySelector('button')!.click()
      })
      expect(modal()).toBeNull()

      // 3. 이미 선택한 인물 다시 클릭 → 선택은 그대로, 상세 모달 다시 오픈
      await act(() => {
        findPersonRow('김민수').click()
      })
      expect(findPersonRow('김민수').getAttribute('aria-current')).toBe('true')
      expect(modal()?.getAttribute('data-person-id')).toBe('V0002')

      // 4. 목록 순서대로 옆 사람 상세로 옮기면 목록 선택도 따라감
      const names = [
        ...host.querySelectorAll<HTMLButtonElement>('ul[aria-label="결과 인물"] li button'),
      ].map((el) => el.textContent)
      const at = names.findIndex((name) => name.includes('김민수'))
      expect(modal()?.getAttribute('data-position')).toBe(`${at + 1}/${names.length}`)
      await act(() => modal()!.querySelector<HTMLElement>('[data-testid="previous"]')!.click())
      expect(modal()?.getAttribute('data-person-id')).toBe('V0001')
      expect(findPersonRow('홍선희').getAttribute('aria-current')).toBe('true')
      // 닫으면 처음 연 줄이 아니라 마지막에 본 사람의 줄로 포커스
      await act(() => modal()!.querySelector('button')!.click())
      expect(document.activeElement).toBe(findPersonRow('홍선희'))
    } finally {
      await act(() => root.unmount())
      host.remove()
    }
  })
})

describe('SearchResultView 뒤로 가기', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  const entry = (question: string, unavailable = false) => ({
    question,
    summary: '',
    empty: false,
    askedAt: null,
    unavailable,
  })

  /** 화면을 새로 띄움 (다른 질문 단계에 갔다 온 것과 같음) */
  async function mount(props: Partial<Parameters<typeof SearchResultView>[0]>) {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    const client = new QueryClient()
    await act(() =>
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(SearchResultView, {
            question: '그중 PM',
            askedAt: '2026-12-08T00:00:00Z',
            result: sampleResult,
            ...props,
          }),
        ),
      ),
    )
    return {
      host,
      backButton: () =>
        [...host.querySelectorAll('button')].find((el) => el.textContent?.trim() === '뒤로')!,
      unmount: () => act(() => root.unmount()),
    }
  }

  it('되돌릴 펼치기가 없으면 이전 질문 단계로 간다', async () => {
    const onPick = vi.fn()
    const turnHistory = {
      entries: [entry('Java 개발자'), entry('그중 PM')],
      current: 1,
      previous: 0,
      onPick,
    }
    const view = await mount({ turnHistory })
    expect(view.backButton().getAttribute('aria-label')).toBe('뒤로 (이전 질문 결과로)')
    await act(() => view.backButton().click())
    expect(onPick).toHaveBeenCalledExactlyOnceWith(0)
    await view.unmount()
  })

  it('첫 질문이거나, 답을 기다리는 중이거나, 앞 단계를 다시 열 수 없으면 꺼져 있다', async () => {
    const onPick = vi.fn()
    const entries = [entry('Java 개발자'), entry('그중 PM')]
    for (const props of [
      { turnHistory: { entries, current: 0, previous: null, onPick } },
      { turnHistory: { entries, current: 1, previous: 0, onPick }, asking: true },
      { turnHistory: { entries, current: 1, previous: null, onPick } },
      {},
    ]) {
      const view = await mount(props)
      expect(view.backButton().disabled).toBe(true)
      await view.unmount()
    }
  })

  it('다시 열면 보던 그래프와 필터가 그대로고, 펼치기를 먼저 되돌린 뒤 이전 질문으로 간다', async () => {
    let saved: GraphView | undefined
    const onViewChange = (view: GraphView) => {
      saved = view
    }
    const first = await mount({ onViewChange })
    await first.unmount()
    const { explorer, filter } = saved!
    // V0002를 고르고 한 번 펼친 상태로 보관했다고 봄
    const left: GraphView = {
      ...saved!,
      explorer: { ...explorer, selectedId: 'V0002', back: [{ ...explorer, filter }] },
      filter: { ...filter, off: { ...filter.off, role: ['PM'] } },
    }

    const onPick = vi.fn()
    const again = await mount({
      onViewChange,
      savedView: left,
      turnHistory: {
        entries: [entry('Java 개발자'), entry('그중 PM')],
        current: 1,
        previous: 0,
        onPick,
      },
    })
    expect(saved!.explorer.selectedId).toBe('V0002')
    expect(saved!.filter.off.role).toEqual(['PM'])

    expect(again.backButton().getAttribute('aria-label')).toBe('뒤로')
    await act(() => again.backButton().click())
    expect(onPick).not.toHaveBeenCalled()
    expect(saved!.explorer.selectedId).toBeNull()
    expect(saved!.filter.off.role).toEqual([])
    await act(() => again.backButton().click())
    expect(onPick).toHaveBeenCalledExactlyOnceWith(0)
    await again.unmount()
  })

  it('기록을 다시 열어 세션 id가 바뀌어도 보던 그래프를 이어 본다', async () => {
    let saved: GraphView | undefined
    const onViewChange = (view: GraphView) => {
      saved = view
    }
    await (await mount({ onViewChange })).unmount()
    const left = { ...saved!, explorer: { ...saved!.explorer, selectedId: 'V0002' } }
    const view = await mount({
      onViewChange,
      savedView: left,
      result: { ...sampleResult, sessionId: 'session-2' },
    })
    expect(saved!.explorer.selectedId).toBe('V0002')
    await view.unmount()
  })

  it('같은 단계여도 결과나 질문이 달라졌으면 옛 그래프를 이어 보지 않는다', async () => {
    let saved: GraphView | undefined
    const onViewChange = (view: GraphView) => {
      saved = view
    }
    await (await mount({ onViewChange })).unmount()
    const left: GraphView = {
      ...saved!,
      explorer: { ...saved!.explorer, selectedId: 'V0002' },
      filter: { ...saved!.filter, off: { ...saved!.filter.off, role: ['PM'] } },
    }

    // 다시 받은 결과가 달라짐: 그래프는 새로, 끈 필터는 그대로
    const { nodes, edges } = sampleResult.graph
    const smaller = { ...sampleResult, graph: { nodes: nodes.slice(0, -1), edges } }
    const changed = await mount({ onViewChange, savedView: left, result: smaller })
    expect(saved!.explorer.selectedId).toBeNull()
    expect(saved!.filter.off.role).toEqual(['PM'])
    await changed.unmount()

    // 다른 질문: 필터도 이어 쓰지 않음
    const other = await mount({ onViewChange, savedView: left, question: '다른 탭 질문' })
    expect(saved!.explorer.selectedId).toBeNull()
    expect(saved!.filter.off.role).toEqual([])
    await other.unmount()
  })

  it('단계를 옮겨 포커스가 사라졌을 때만 제목으로 옮긴다', async () => {
    const first = await mount({})
    expect(document.activeElement).toBe(document.body)
    await first.unmount()
    const moved = await mount({ focusTitle: true })
    expect(document.activeElement?.tagName).toBe('H1')
    await moved.unmount()
  })

  it('다른 결과(직접 고른 기간)를 보던 모습은 처음 그래프에 섞지 않는다', async () => {
    let saved: GraphView | undefined
    const onViewChange = (view: GraphView) => {
      saved = view
    }
    await (await mount({ onViewChange })).unmount()
    const other = {
      ...saved!,
      reopened: true,
      explorer: { ...saved!.explorer, selectedId: 'V0002' },
    }
    const view = await mount({ onViewChange, savedView: other })
    expect(saved!.reopened).toBe(false)
    expect(saved!.explorer.selectedId).toBeNull()
    await view.unmount()
  })
})

describe('SearchResultView 결과 인물 순서', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('기간을 바꾸면 목록이 그 기간의 추천순과 이유로 바뀐다', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const span = (personIds: string[], reason: string) => ({
      from: null,
      to: null,
      total: personIds.length,
      personIds,
      notes: Object.fromEntries(personIds.map((id) => [id, { reasons: [reason], weak: null }])),
      complete: true,
    })
    const recent = span(['V0002', 'V0001'], '기간 안에 PM 3개월')
    // 날짜가 있는 프로젝트가 있어야 기간을 고를 수 있음
    const start = `${new Date().getFullYear()}-01`
    const result: SearchResult = {
      ...sampleResult,
      graph: {
        nodes: [
          ...sampleResult.graph.nodes,
          {
            id: 'P0001',
            kind: 'project',
            name: '가상 사업',
            attrs: {
              start,
              end: null,
              client: null,
              domain: null,
              program: null,
              phase: null,
              headcount: 2,
            },
          },
        ],
        edges: ['V0001', 'V0002'].map((source) => ({
          id: `${source}-P0001`,
          type: 'PARTICIPATED_IN' as const,
          source,
          target: 'P0001',
          attrs: {
            roles: [{ id: 'R0001', name: 'PM' }],
            techs: [],
            start,
            end: null,
            periods: [],
            days: null,
            durationMonths: null,
            planned: false,
          },
        })),
      },
      periods: { all: span(['V0001', 'V0002'], 'PM 60개월'), y1: recent, y3: recent, y5: recent },
    }
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    await act(() =>
      root.render(
        createElement(
          QueryClientProvider,
          { client: new QueryClient() },
          createElement(SearchResultView, {
            question: 'PM 해 본 사람',
            askedAt: '2026-12-08T00:00:00Z',
            result,
          }),
        ),
      ),
    )
    const press = (text: string) =>
      act(() =>
        [...host.querySelectorAll<HTMLButtonElement>('#result-side-panel button')]
          .find((el) => el.textContent.startsWith(text))!
          .click(),
      )
    const rows = () =>
      [...host.querySelectorAll('ul[aria-label="결과 인물"] button')].map((el) => [
        el.textContent.includes('김민수') ? '김민수' : '홍선희',
        el.textContent.includes('기간 안에') ? '기간' : '전체',
      ])

    // 사람을 찾은 답이라 목록부터 열려 있음
    for (const [period, expected] of [
      [
        '최근 1년',
        [
          ['김민수', '기간'],
          ['홍선희', '기간'],
        ],
      ],
      [
        '전체',
        [
          ['홍선희', '전체'],
          ['김민수', '전체'],
        ],
      ],
    ] as const) {
      expect(rows()).toHaveLength(2)
      await press('필터')
      await press(period)
      await press('결과 인물')
      expect(rows()).toEqual(expected)
      // '비슷한 인재'에서 먼저 보여 줄 사람도 고른 기간의 결과 인물
      await press(expected[0][0])
      const modal = host.querySelector('[data-testid="person-detail-modal"]')!
      expect(modal.getAttribute('data-result-people')).toBe(
        period === '전체' ? 'V0001,V0002' : 'V0002,V0001',
      )
      await act(() => modal.querySelector('button')!.click())
      await press(expected[0][0])
    }
    await act(() => root.unmount())
  })
})

describe('SearchResultView 인물 비교', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('그래프에서 담으면 결과 인물 탭이 열리고, 목록에 없는 사람도 이름으로 상세를 연다', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    await act(() =>
      root.render(
        createElement(
          QueryClientProvider,
          { client: new QueryClient() },
          createElement(SearchResultView, {
            question: 'Java 개발자',
            askedAt: '2026-12-08T00:00:00Z',
            result: sampleResult,
          }),
        ),
      ),
    )
    const press = (text: string) =>
      act(() =>
        [...host.querySelectorAll('button')].find((el) => el.textContent.startsWith(text))!.click(),
      )
    const chips = () => host.querySelector('section[aria-label="비교할 인물"]')?.textContent ?? ''
    await press('필터')
    expect(host.querySelector('ul[aria-label="결과 인물"]')).toBeNull()
    await act(() => canvas.onCompare({ id: 'V0099', name: '펼친 사람' }))
    expect(chips()).toContain('펼친 사람')
    await act(() => canvas.onCompare({ id: 'V0001', name: '홍선희' }))
    await press('비교하기')
    await act(() => host.querySelector<HTMLElement>('[data-testid="compare"]')!.click())
    const modal = host.querySelector('[data-testid="person-detail-modal"]')
    expect(modal?.getAttribute('data-person-name')).toBe('펼친 사람')
    // 목록에서 연 게 아니면 옆 사람으로 옮기는 버튼이 없음
    expect(modal?.getAttribute('data-position')).toBeNull()
    await act(() => root.unmount())
  })

  it('고른 순서대로 비교하고, 비교 창에서 연 상세를 닫으면 비교로 돌아온다', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    await act(() =>
      root.render(
        createElement(
          QueryClientProvider,
          { client: new QueryClient() },
          createElement(SearchResultView, {
            question: 'Java 개발자',
            askedAt: '2026-12-08T00:00:00Z',
            result: sampleResult,
          }),
        ),
      ),
    )
    const click = (selector: string) =>
      act(() => host.querySelector<HTMLElement>(selector)!.click())
    await click('[aria-label="김민수 비교에 담기"]')
    await click('[aria-label="홍선희 비교에 담기"]')
    const button = [...host.querySelectorAll('button')].find((el) => el.textContent === '비교하기')
    await act(() => button!.click())
    const dialog = () => host.querySelector('[data-testid="compare"]')
    expect(dialog()?.textContent).toBe('김민수,홍선희')
    await click('[data-testid="compare"]')
    const modal = () => host.querySelector('[data-testid="person-detail-modal"]')
    expect(modal()?.getAttribute('data-person-id')).toBe('V0002')
    await act(() => modal()!.querySelector('button')!.click())
    expect(modal()).toBeNull()
    expect(dialog()).not.toBeNull()
    await act(() => root.unmount())
  })
})
