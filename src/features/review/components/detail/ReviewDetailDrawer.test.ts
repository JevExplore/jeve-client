import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import { act, createElement, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import { addDictionaryAlias } from '@/api/dictionary'
import type * as MastersApi from '@/api/masters'
import { createMaster, getMasters } from '@/api/masters'
import type { CreateMasterResult } from '@/features/master'

import type { ReviewItem } from '../../types'
import ReviewDetailDrawer from './ReviewDetailDrawer'
import { SUBMIT_KEY_DELAY_MS } from './ReviewDetailPanel'

vi.mock('@/api/masters', async (original) => ({
  ...(await original<typeof MastersApi>()),
  getMasters: vi.fn(),
  createMaster: vi.fn(),
}))
vi.mock('@/api/dictionary', () => ({ addDictionaryAlias: vi.fn() }))

function withDialogPolyfill(fn: () => Promise<void>) {
  return async () => {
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
    try {
      await fn()
    } finally {
      if (!hasModalSupport) {
        Reflect.deleteProperty(dialogPrototype, 'showModal')
        Reflect.deleteProperty(dialogPrototype, 'close')
      }
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    }
  }
}

const setInputValue = (input: HTMLInputElement, value: string) => {
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setValue.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

/** '마스터에서 고르기' 버튼 (라디오가 아니라 창을 여는 버튼) */
const pickMasterButton = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes('마스터에서 고르기'),
  )!

/** 카드가 열린 직후 승인 키를 무시하는 시간을 넘김 */
const passSubmitDelay = () => {
  const now = performance.now()
  // 딱 맞추면 소수 계산 때문에 조금 모자랄 수 있어 1ms 더
  vi.spyOn(performance, 'now').mockReturnValue(now + SUBMIT_KEY_DELAY_MS + 1)
}

const techCard = (overrides: Partial<ReviewItem> = {}): ReviewItem => ({
  rowCode: 'V0001-001',
  taskId: 1,
  decisionRevision: 0,
  type: 'tech',
  person: '인물',
  source: '리액트',
  context: '',
  summary: { meta: '', label: '' },
  confidence: 0,
  raw: [],
  pieces: [{ text: '리액트', candidates: [] }],
  pickFromMaster: true,
  approvesClient: false,
  ...overrides,
})

it(
  '카드가 목록에서 빠지면 생성 창을 닫고 다른 카드가 열려도 이전 창을 띄우지 않는다',
  withDialogPolyfill(async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    vi.mocked(getMasters)
      .mockReset()
      .mockResolvedValue({ entries: [], total: 0, counts: {}, page: 0, size: 50 })
    vi.mocked(createMaster).mockReset()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const card = techCard({ source: '기술 이름', pieces: [{ text: '기술 이름', candidates: [] }] })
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
      await act(async () => pickMasterButton(container).click())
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
    }
  }),
)

it(
  '저장 중 검토 카드가 사라지고 다른 카드가 열려도 등록 코드와 첫 별칭 실패 안내는 목록에 남고 다음 카드 선택은 바뀌지 않는다',
  withDialogPolyfill(async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const created = {
      type: 'tech' as const,
      code: 'S0002',
      name: 'React',
      category: '프레임워크',
      aliasCount: 0,
      changeId: 'change-2',
    }
    vi.mocked(getMasters)
      .mockReset()
      .mockResolvedValue({
        entries: [{ ...created, code: 'S0001', name: 'Vue' }],
        total: 1,
        counts: {},
        page: 0,
        size: 200,
      })
    let resolveCreate!: (value: typeof created) => void
    vi.mocked(createMaster)
      .mockReset()
      .mockImplementation(() => new Promise((resolve) => (resolveCreate = resolve)))
    vi.mocked(addDictionaryAlias)
      .mockReset()
      .mockRejectedValue(
        Object.assign(new AxiosError('conflict'), {
          response: {
            status: 409,
            data: { isSuccess: false, code: 'DICTIONARY4091', message: '이미 등록된 별칭입니다.' },
          },
        }),
      )

    const card1 = techCard({ taskId: 1, rowCode: 'V0001-001' })
    const card2 = techCard({
      taskId: 2,
      rowCode: 'V0001-002',
      source: '자바',
      pieces: [
        {
          text: '자바',
          candidates: [{ code: 'S0099', label: 'Java', score: 90 }],
        },
      ],
    })
    const onResolve = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    let setCurrent!: (item: ReviewItem | null) => void

    function Harness() {
      const [item, setItem] = useState<ReviewItem | null>(card1)
      const [notice, setNotice] = useState<string | null>(null)
      setCurrent = setItem
      return createElement(
        'div',
        null,
        notice && createElement('p', { 'data-list-notice': 'true' }, notice),
        createElement(ReviewDetailDrawer, {
          item,
          onClose: vi.fn(),
          onMove: vi.fn(),
          onResolve,
          onMasterSaved: (result: CreateMasterResult) =>
            setNotice(result.aliasError ?? `${result.created.code} 추가됨`),
        }),
      )
    }

    try {
      await act(async () =>
        root.render(createElement(QueryClientProvider, { client }, createElement(Harness))),
      )
      await act(async () => pickMasterButton(container).click())
      const openCreate = [...container.querySelectorAll<HTMLButtonElement>('dialog button')].find(
        (b) => b.textContent?.includes('만들기'),
      )!
      await act(async () => openCreate.click())

      const category = container.querySelector<HTMLSelectElement>('dialog select')!
      await vi.waitFor(() =>
        expect(category.querySelector('option[value="프레임워크"]')).not.toBeNull(),
      )
      const [nameInput, aliasInput] = [
        ...container.querySelectorAll<HTMLInputElement>('dialog input'),
      ]
      act(() => {
        setInputValue(nameInput, 'React')
        category.value = '프레임워크'
        category.dispatchEvent(new Event('change', { bubbles: true }))
        setInputValue(aliasInput, '리액트')
      })
      const submit = container.querySelector<HTMLButtonElement>('dialog button[type="submit"]')!
      act(() => submit.click())
      await vi.waitFor(() => expect(createMaster).toHaveBeenCalledOnce())

      // 저장 요청이 진행 중인 상태에서 첫 카드가 빠지고 다음 카드가 열림
      await act(async () => setCurrent(card2))
      expect(container.querySelector('dialog form')).toBeNull()

      // 서버가 마스터 생성 성공 + 첫 별칭 실패를 반환
      await act(async () => {
        resolveCreate(created)
        await new Promise((resolve) => setTimeout(resolve, 0))
      })

      await vi.waitFor(() => {
        const noticeText = container.querySelector('[data-list-notice]')?.textContent ?? ''
        expect(noticeText).toContain('S0002')
        expect(noticeText).toContain('이미 등록된 별칭입니다.')
      })

      // 다음 카드(card2)의 선택은 기존 후보 S0099 그대로 유지됨
      const checked = container.querySelector<HTMLInputElement>('input[type="radio"]:checked')
      expect(checked?.value).toBe('S0099')
    } finally {
      act(() => root.unmount())
      container.remove()
      client.clear()
    }
  }),
)

it(
  '첫 별칭 저장에 성공한 표기는 승인 시 중복 등록 요청을 빼고, 첫 별칭이 실패하면 승인에서 다시 등록할 수 있다',
  withDialogPolyfill(async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const created = {
      type: 'tech' as const,
      code: 'S0010',
      name: 'React',
      category: '프레임워크',
      aliasCount: 0,
      changeId: 'change-10',
    }
    vi.mocked(getMasters)
      .mockReset()
      .mockResolvedValue({
        entries: [{ ...created, code: 'S0001', name: 'Vue' }],
        total: 1,
        counts: {},
        page: 0,
        size: 200,
      })
    vi.mocked(createMaster).mockReset().mockResolvedValue(created)
    vi.mocked(addDictionaryAlias)
      .mockReset()
      .mockResolvedValueOnce({} as never)
      .mockRejectedValueOnce(new AxiosError('server error'))

    const runScenario = async (taskId: number) => {
      const onResolve = vi.fn()
      const container = document.createElement('div')
      document.body.append(container)
      const root = createRoot(container)
      try {
        await act(async () =>
          root.render(
            createElement(
              QueryClientProvider,
              { client },
              createElement(ReviewDetailDrawer, {
                item: techCard({ taskId }),
                onClose: vi.fn(),
                onMove: vi.fn(),
                onResolve,
              }),
            ),
          ),
        )
        await act(async () => pickMasterButton(container).click())
        const openCreate = [...container.querySelectorAll<HTMLButtonElement>('dialog button')].find(
          (b) => b.textContent?.includes('만들기'),
        )!
        await act(async () => openCreate.click())
        const category = container.querySelector<HTMLSelectElement>('dialog select')!
        await vi.waitFor(() =>
          expect(category.querySelector('option[value="프레임워크"]')).not.toBeNull(),
        )
        const [nameInput, aliasInput] = [
          ...container.querySelectorAll<HTMLInputElement>('dialog input'),
        ]
        act(() => {
          setInputValue(nameInput, 'React')
          category.value = '프레임워크'
          category.dispatchEvent(new Event('change', { bubbles: true }))
          setInputValue(aliasInput, '리액트')
        })
        await act(async () =>
          container.querySelector<HTMLButtonElement>('dialog button[type="submit"]')!.click(),
        )
        await vi.waitFor(() =>
          expect(
            container.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value,
          ).toBe('S0010'),
        )
        const hasAliasCheckbox = container.querySelector('input[type="checkbox"]') !== null
        const approveButton = [...container.querySelectorAll<HTMLButtonElement>('button')].find(
          (b) => b.textContent === '승인',
        )!
        await act(async () => approveButton.click())
        return { hasAliasCheckbox, decision: onResolve.mock.calls[0]?.[1] }
      } finally {
        act(() => root.unmount())
        container.remove()
      }
    }

    try {
      // 1) 첫 별칭 저장 성공 → 체크박스 숨김 & 승인 요청에 registerAlias 제외
      const succeeded = await runScenario(10)
      expect(succeeded.hasAliasCheckbox).toBe(false)
      expect(succeeded.decision).toEqual({
        decisionRevision: 0,
        action: 'approve',
        itemIds: ['S0010'],
      })

      // 2) 첫 별칭 저장 실패 → 체크박스 유지 & 승인 요청에서 다시 등록 가능
      const failed = await runScenario(11)
      expect(failed.hasAliasCheckbox).toBe(true)
      expect(failed.decision).toEqual({
        decisionRevision: 0,
        action: 'approve',
        itemIds: ['S0010'],
        registerAlias: true,
        aliases: [{ text: '리액트', itemId: 'S0010' }],
      })
    } finally {
      client.clear()
    }
  }),
)

it(
  '입사 전 고객사 카드는 마스터 고객사 목록에서 고른 고객사로 clientId 승인한다',
  withDialogPolyfill(async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    vi.mocked(getMasters)
      .mockReset()
      .mockResolvedValue({
        entries: [
          { type: 'client', code: 'C0061', name: '한빛물류', category: '유통', aliasCount: 0 },
        ],
        total: 1,
        counts: { client: 1 },
        page: 0,
        size: 50,
      })
    vi.mocked(createMaster).mockReset()
    const onResolve = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const card = techCard({
      type: 'project',
      source: '한빛물류 운영',
      context: '한빛물류',
      pieces: [{ text: '한빛물류', candidates: [] }],
      approvesClient: true,
    })
    try {
      await act(async () =>
        root.render(
          createElement(
            QueryClientProvider,
            { client },
            createElement(ReviewDetailDrawer, {
              item: card,
              onClose: vi.fn(),
              onMove: vi.fn(),
              onResolve,
            }),
          ),
        ),
      )
      await act(async () => pickMasterButton(container).click())
      expect(vi.mocked(getMasters).mock.calls[0][0]).toMatchObject({ type: 'client' })
      // 원천 표기는 프로젝트명이 아니라 고객사 표기
      expect(container.querySelector('dialog')?.textContent).toContain("'한빛물류'")
      const entry = await vi.waitFor(() => {
        const found = [...container.querySelectorAll<HTMLButtonElement>('dialog li button')].find(
          (b) => b.textContent?.includes('C0061'),
        )
        expect(found).toBeDefined()
        return found!
      })
      await act(async () => entry.click())
      const pick = [...container.querySelectorAll<HTMLButtonElement>('dialog button')].find((b) =>
        b.textContent?.includes('이 항목으로 고르기'),
      )!
      await act(async () => pick.click())
      const approve = [...container.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent === '승인',
      )!
      await act(async () => approve.click())
      expect(onResolve).toHaveBeenCalledWith(card, {
        decisionRevision: 0,
        action: 'approve',
        clientId: 'C0061',
        preHire: true,
      })

      // 마스터에서 고른 뒤에도 수정 요청 칸이 남아 있어 마음을 바꿀 수 있음
      await act(async () =>
        container.querySelector<HTMLInputElement>('input[value="not-listed"]')!.click(),
      )
      const request = [...container.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent === '수정 요청',
      )!
      await act(async () => request.click())
      expect(onResolve).toHaveBeenLastCalledWith(
        card,
        expect.objectContaining({ action: 'changes_requested' }),
      )
    } finally {
      act(() => root.unmount())
      container.remove()
      client.clear()
    }
  }),
)

it(
  '목록에 없음 · 수정 요청을 고르면 창이 열리지 않고 제출 버튼이 수정 요청으로 바뀐다',
  withDialogPolyfill(async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    vi.mocked(getMasters).mockReset()
    const onResolve = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const card = techCard({
      type: 'project',
      source: '상담 AI',
      pieces: [
        { text: '상담 AI', candidates: [{ code: 'P0001', label: 'SKT 상담 AI', score: 70 }] },
      ],
    })
    try {
      await act(async () =>
        root.render(
          createElement(
            QueryClientProvider,
            { client },
            createElement(ReviewDetailDrawer, {
              item: card,
              onClose: vi.fn(),
              onMove: vi.fn(),
              onResolve,
            }),
          ),
        ),
      )
      await act(async () =>
        container.querySelector<HTMLInputElement>('input[value="not-listed"]')!.click(),
      )
      expect(container.querySelector('dialog')?.open ?? false).toBe(false)
      expect(getMasters).not.toHaveBeenCalled()
      const submit = [...container.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent === '수정 요청',
      )!
      await act(async () => submit.click())
      expect(onResolve).toHaveBeenCalledWith(
        card,
        expect.objectContaining({ action: 'changes_requested' }),
      )
    } finally {
      act(() => root.unmount())
      container.remove()
      client.clear()
    }
  }),
)

it(
  '숫자 키로 후보를 고른다. 조각이 여럿이면 번호가 이어지고, 확정된 조각은 건너뛴다',
  withDialogPolyfill(async () => {
    const client = new QueryClient()
    const onResolve = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    const options = (...codes: string[]) =>
      codes.map((code) => ({ code, label: `이름 ${code}`, score: 50 }))
    const card = techCard({
      pieces: [
        { text: '카프카', candidates: options('S1', 'S2') },
        { text: '자바', confirmed: 'Java', itemId: 'S9' },
        { text: '배치', candidates: options('S3', 'S4') },
      ],
    })
    const render = (submitting: boolean) =>
      act(async () =>
        root.render(
          createElement(
            QueryClientProvider,
            { client },
            createElement(
              'div',
              { 'data-review-shortcuts': true },
              createElement('input', { type: 'search' }),
              createElement(ReviewDetailDrawer, {
                item: card,
                onClose: vi.fn(),
                onMove: vi.fn(),
                onResolve,
                submitting,
              }),
            ),
          ),
        ),
      )
    const press = (key: string, target: Element) =>
      act(async () => {
        target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      })
    const checked = () =>
      [...container.querySelectorAll<HTMLInputElement>('input:checked')].map((el) => el.value)
    try {
      await render(false)
      const panel = container.querySelector('[data-review-panel]')!
      expect([...panel.querySelectorAll('kbd')].map((el) => el.textContent)).toEqual([
        '1',
        '2',
        '3',
        '4',
      ])
      expect(checked()).toEqual(['S1', 'S3'])
      await press('2', panel)
      expect(checked()).toEqual(['S2', 'S3'])
      // 라디오에 포커스가 있어도 됨
      await press('4', panel.querySelector('input[value="S1"]')!)
      expect(checked()).toEqual(['S2', 'S4'])
      // 고른 칸이 보이게 옮기고, 화살표가 거기서 이어지게 포커스도 옮김
      const picked = panel.querySelector('input[value="S4"]')!
      expect(document.activeElement).toBe(picked)
      expect(scrollIntoView.mock.contexts.at(-1)).toBe(picked.closest('label'))
      // 없는 번호, 검색칸, 보내는 중에는 그대로
      await press('5', panel)
      await press('1', container.querySelector('input[type="search"]')!)
      await render(true)
      await press('1', panel)
      expect(checked()).toEqual(['S2', 'S4'])
      await render(false)
      passSubmitDelay()
      await press('Enter', panel)
      expect(onResolve).toHaveBeenCalledWith(
        card,
        expect.objectContaining({ itemIds: ['S2', 'S9', 'S4'] }),
      )
    } finally {
      act(() => root.unmount())
      container.remove()
      client.clear()
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    }
  }),
)

it(
  '저장하는 동안 누른 숫자 뒤의 승인 키는, 다음 카드에서 후보를 고를 때까지 받지 않는다',
  withDialogPolyfill(async () => {
    const client = new QueryClient()
    const onResolve = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    Element.prototype.scrollIntoView = vi.fn()
    const card = (taskId: number) =>
      techCard({
        taskId,
        rowCode: `V000${taskId}-001`,
        pieces: [
          {
            text: '카프카',
            candidates: ['S1', 'S2'].map((code) => ({ code, label: code, score: 50 })),
          },
        ],
      })
    const render = (item: ReviewItem, submitting = false) =>
      act(async () =>
        root.render(
          createElement(
            QueryClientProvider,
            { client },
            createElement(
              'div',
              { 'data-review-shortcuts': true },
              createElement(ReviewDetailDrawer, {
                item,
                onClose: vi.fn(),
                onMove: vi.fn(),
                onResolve,
                submitting,
              }),
            ),
          ),
        ),
      )
    const press = (key: string) =>
      act(async () => {
        passSubmitDelay()
        container
          .querySelector('[data-review-panel]')!
          .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      })
    const sent = () =>
      onResolve.mock.calls.map(([item, decision]) => [
        (item as ReviewItem).taskId,
        (decision as { itemIds?: string[] }).itemIds,
      ])
    try {
      await render(card(1))
      await press('2')
      await press('a')
      await render(card(1), true)
      await press('2')
      await render(card(2))
      await press('a')
      expect(sent()).toEqual([[1, ['S2']]])
      expect(container.textContent).toContain('후보를 다시 골라 주세요')
      await press('2')
      expect(container.textContent).not.toContain('후보를 다시 골라 주세요')
      await press('a')
      expect(sent()[1]).toEqual([2, ['S2']])
      // 저장에 실패해 같은 카드에서 다시 고르면 그대로 보냄. 다음 카드에도 남지 않음
      await press('1')
      await press('a')
      await render(card(3))
      await press('a')
      expect(sent().slice(2)).toEqual([
        [2, ['S1']],
        [3, ['S1']],
      ])
      // 처리한 행이 사라져 포커스가 body에 있을 때 누른 숫자도 셈
      await act(async () => {
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }))
      })
      await render(card(4))
      await press('a')
      expect(sent()).toHaveLength(4)
    } finally {
      act(() => root.unmount())
      container.remove()
      client.clear()
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    }
  }),
)
