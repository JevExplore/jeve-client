import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import type * as MastersApi from '@/api/masters'
import { createMaster, getMasters } from '@/api/masters'

import type { ReviewItem } from '../../types'
import ReviewDetailDrawer from './ReviewDetailDrawer'

vi.mock('@/api/masters', async (original) => ({
  ...(await original<typeof MastersApi>()),
  getMasters: vi.fn(),
  createMaster: vi.fn(),
}))

it('카드가 목록에서 빠지면 생성 창을 닫고 다른 카드가 열려도 이전 창을 띄우지 않는다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const dialogPrototype = HTMLDialogElement.prototype
  const hasModalSupport = Boolean(dialogPrototype.showModal)
  if (!hasModalSupport) {
    dialogPrototype.showModal = function () {
      this.open = true
    }
    dialogPrototype.close = function () {
      this.open = false
    }
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  vi.mocked(getMasters).mockResolvedValue({ entries: [], total: 0, counts: {}, page: 0, size: 50 })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const card: ReviewItem = {
    rowCode: 'V0001-001',
    taskId: 1,
    decisionRevision: 0,
    type: 'tech',
    person: '인물',
    source: '기술 이름',
    context: '',
    summary: { meta: '', label: '' },
    confidence: 0,
    raw: [],
    pieces: [{ text: '기술 이름', candidates: [] }],
    pickFromMaster: true,
    approvesClient: false,
  }
  const render = (item: ReviewItem | null) =>
    act(async () =>
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(ReviewDetailDrawer, {
            item,
            onClose: vi.fn(),
            onMove: vi.fn(),
            onResolve: vi.fn(),
          }),
        ),
      ),
    )
  try {
    await render(card)
    const notListed = container.querySelector<HTMLInputElement>('input[value="not-listed"]')!
    await act(async () => notListed.click())
    expect(container.querySelector('dialog')?.open).toBe(true)
    const create = [...container.querySelectorAll<HTMLButtonElement>('dialog button')].find((b) =>
      b.textContent?.includes('만들기'),
    )!
    await act(async () => create.click())
    expect(container.querySelector('dialog form')).not.toBeNull()

    await render(null)
    expect(container.querySelector('dialog')?.open).toBe(false)
    expect(container.querySelector('dialog form')).toBeNull()
    await render(card)
    expect(container.querySelector('dialog')?.open).toBe(false)
    expect(createMaster).not.toHaveBeenCalled()
  } finally {
    act(() => root.unmount())
    container.remove()
    client.clear()
    if (!hasModalSupport) {
      Reflect.deleteProperty(dialogPrototype, 'showModal')
      Reflect.deleteProperty(dialogPrototype, 'close')
    }
    vi.unstubAllGlobals()
  }
})
