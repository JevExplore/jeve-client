import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'

import ReviewDetailDrawer from '../components/detail/ReviewDetailDrawer'
import { SUBMIT_KEY_DELAY_MS } from '../components/detail/ReviewDetailPanel'
import type { ReviewItem } from '../types'
import { ROW_EXIT_MS, useReviewQueue } from './useReviewQueue'

const card = (taskId: number): ReviewItem => ({
  rowCode: `V000${taskId}-001`,
  taskId,
  decisionRevision: 0,
  type: 'project',
  person: `가상${taskId}`,
  source: '상담 시스템',
  context: '',
  summary: { meta: '', label: '' },
  confidence: 70,
  raw: [],
  pieces: [{ text: '상담 시스템', candidates: [{ code: 'P0001', label: '상담', score: 70 }] }],
  pickFromMaster: false,
  approvesClient: false,
})
const cards = [1, 2, 3, 4].map(card)

/** ReviewPage처럼 단축키 영역 안에 상세 패널을 둠. 승인은 바로 성공한 것으로 */
function Review({ onApprove }: { onApprove: (item: ReviewItem) => void }) {
  const queue = useReviewQueue(cards)
  return createElement(
    'div',
    { 'data-review-shortcuts': true },
    createElement(ReviewDetailDrawer, {
      item: queue.selected,
      onClose: queue.clearSelection,
      onMove: queue.moveSelection,
      onResolve: (item) => {
        onApprove(item)
        queue.resolve(item)
      },
    }),
  )
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('A 키만으로 카드를 이어서 승인한다. 한글 입력 상태의 ㅁ도 받는다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.useFakeTimers()
  const onApprove = vi.fn()
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  await act(() =>
    root.render(
      createElement(
        QueryClientProvider,
        { client: new QueryClient() },
        createElement(Review, { onApprove }),
      ),
    ),
  )
  const panel = () => host.querySelector<HTMLElement>('[data-review-panel]')!
  panel().focus()

  const press = (key: string) =>
    act(() => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    })

  for (const key of ['a', 'A', 'ㅁ']) {
    const before = panel()
    // 카드가 열리자마자 누른 키는 앞 카드에 연달아 누른 것일 수 있어 안 받음
    press(key)
    await act(() => vi.advanceTimersByTime(SUBMIT_KEY_DELAY_MS))
    expect(panel()).toBe(before)
    press(key)
    await act(() => vi.advanceTimersByTime(ROW_EXIT_MS + 50))
    expect(panel()).not.toBe(before)
    expect(document.activeElement).toBe(panel())
  }
  expect(onApprove.mock.calls.map(([item]) => (item as ReviewItem).taskId)).toEqual([1, 2, 3])

  // 포커스가 화면 밖에 있으면 받지 않음
  panel().blur()
  act(() => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
  })
  expect(onApprove).toHaveBeenCalledTimes(3)
  await act(() => root.unmount())
  host.remove()
})

type Queue = ReturnType<typeof useReviewQueue>

function QueueProbe({ items, onQueue }: { items: ReviewItem[]; onQueue: (queue: Queue) => void }) {
  const queue = useReviewQueue(items)
  useEffect(() => onQueue(queue))
  return createElement(ReviewDetailDrawer, {
    item: queue.selected,
    onClose: vi.fn(),
    onMove: vi.fn(),
    onResolve: vi.fn(),
  })
}

it('다른 관리자가 먼저 처리해 목록에서 빠진 카드면, 바로 다음 카드를 열고 포커스를 옮긴다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.useFakeTimers()
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  let queue!: Queue
  const onQueue = (current: Queue) => {
    queue = current
  }
  const render = (items: ReviewItem[]) =>
    act(() =>
      root.render(
        createElement(
          QueryClientProvider,
          { client: new QueryClient() },
          createElement(QueueProbe, { items, onQueue }),
        ),
      ),
    )
  await render(cards)
  const sentFrom = queue
  await render(cards.slice(1))
  expect(queue.selected).toBeNull()
  await act(() => {
    sentFrom.resolve(cards[0], { gone: true })
    vi.advanceTimersByTime(0)
  })
  expect(queue.selected?.taskId).toBe(2)
  expect(document.activeElement).toBe(host.querySelector('[data-review-panel]'))
  await act(() => root.unmount())
  host.remove()
})
