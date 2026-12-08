import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { type SearchResult } from '../types'
import SearchResultView from './SearchResultView'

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
