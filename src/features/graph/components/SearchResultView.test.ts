import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { type SearchResult } from '../types'
import SearchResultView, { type GraphView } from './SearchResultView'

vi.mock('./canvas/ResultGraphCanvas', () => ({
  default: () => createElement('div', { 'data-testid': 'graph-canvas' }),
}))

vi.mock('./detail/PersonDetailModal', () => ({
  default: ({ personId, onClose }: { personId: string | null; onClose: () => void }) =>
    personId
      ? createElement(
          'div',
          { 'data-testid': 'person-detail-modal', 'data-person-id': personId },
          createElement('button', { type: 'button', onClick: onClose }, '닫기'),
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

describe('SearchResultView 결과 인물 선택 토글', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('처음 선택·다른 인물 선택 시 상세 모달을 열고, 이미 선택한 인물을 다시 클릭하면 선택을 취소한다', async () => {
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
      expect(findPersonRow('홍선희').getAttribute('aria-haspopup')).toBeNull()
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

      // 3. 이미 선택한 인물 다시 클릭 → 선택 취소 및 상세 모달 미오픈
      await act(() => {
        findPersonRow('김민수').click()
      })
      expect(findPersonRow('김민수').getAttribute('aria-current')).toBeNull()
      expect(findPersonRow('김민수').getAttribute('aria-haspopup')).toBe('dialog')
      expect(modal()).toBeNull()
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
    const turnHistory = { entries: [entry('Java 개발자'), entry('그중 PM')], current: 1, onPick }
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
      { turnHistory: { entries, current: 0, onPick } },
      { turnHistory: { entries, current: 1, onPick }, asking: true },
      { turnHistory: { entries: [entry('Java 개발자', true), entries[1]], current: 1, onPick } },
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
      turnHistory: { entries: [entry('Java 개발자'), entry('그중 PM')], current: 1, onPick },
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
