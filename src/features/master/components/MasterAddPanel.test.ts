import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import { getQuerySession, masterQueries } from '@/api/query-keys'
import type * as MastersApi from '@/api/masters'
import { createMaster, getMasters } from '@/api/masters'
import { addDictionaryAlias } from '@/api/dictionary'
import MasterAddPanel from './MasterAddPanel'

vi.mock('@/api/masters', async (original) => ({
  ...(await original<typeof MastersApi>()),
  getMasters: vi.fn(),
  createMaster: vi.fn(),
}))
vi.mock('@/api/dictionary', () => ({ addDictionaryAlias: vi.fn() }))

it('고객사 목록 실패 후 재시도해 다음 페이지 고객사로 사업 묶음을 등록한다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const onCreated = vi.fn()
  const created = {
    type: 'program' as const,
    code: 'B0001',
    name: '신규 사업',
    category: '고객사 · 일반',
    aliasCount: null,
    changeId: 'change-1',
  }
  vi.mocked(createMaster).mockResolvedValue(created)
  vi.mocked(getMasters)
    .mockRejectedValueOnce(new Error('timeout'))
    .mockImplementation(async ({ page, size }) => ({
      entries: Array.from({ length: page === 0 ? size : 1 }, (_, i) => ({
        type: 'client',
        code: 'C' + (page * size + i + 1),
        name: '고객사',
        category: '도메인',
        aliasCount: 0,
      })),
      total: 201,
      counts: { client: 201 },
      page,
      size,
    }))
  const retryButton = () =>
    [...container.querySelectorAll('button')].find((b) => b.textContent === '다시 불러오기')
  try {
    await act(async () =>
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(MasterAddPanel, {
            type: 'program',
            initialName: '신규 사업',
            onClose: vi.fn(),
            onCreated,
          }),
        ),
      ),
    )
    await vi.waitFor(async () => {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
      expect(retryButton()).toBeDefined()
    })
    await act(async () => retryButton()!.click())
    await vi.waitFor(async () => {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
      expect(container.querySelector('option[value="C201"]')).not.toBeNull()
    })
    // 백그라운드 갱신만 실패하면 기존 고객사를 유지하며 재시도 경로를 제공한다.
    vi.mocked(getMasters).mockRejectedValueOnce(new Error('refresh timeout'))
    await act(async () => {
      await client.invalidateQueries({
        queryKey: masterQueries.options(getQuerySession(), 'client').queryKey,
      })
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(container.textContent).toContain('이전 목록을 표시하고 있어요')
    expect(retryButton()).toBeDefined()
    expect(container.querySelector('option[value="C201"]')).not.toBeNull()
    await act(async () => retryButton()!.click())
    await vi.waitFor(async () => {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
      expect(retryButton()).toBeUndefined()
    })
    const [customer, programType] = container.querySelectorAll('select')
    act(() => {
      customer.value = 'C201'
      customer.dispatchEvent(new Event('change', { bubbles: true }))
      programType.value = '일반'
      programType.dispatchEvent(new Event('change', { bubbles: true }))
    })
    const submit = container.querySelector<HTMLButtonElement>('button[type=submit]')!
    expect(submit.disabled).toBe(false)
    vi.mocked(getMasters).mockClear()
    await act(async () => submit.click())
    await vi.waitFor(() =>
      expect(onCreated).toHaveBeenCalledWith({ created, aliasError: null, savedFirstAlias: null }),
    )
    expect(createMaster).toHaveBeenCalledExactlyOnceWith({
      type: 'program',
      name: '신규 사업',
      clientId: 'C201',
      programType: '일반',
    })
    expect(addDictionaryAlias).not.toHaveBeenCalled()
    expect(getMasters).not.toHaveBeenCalled()
  } finally {
    act(() => root.unmount())
    container.remove()
    client.clear()
    vi.unstubAllGlobals()
  }
})

it('원천 표기 길이를 검사하고, 중복 제출을 막으며, 응답 끊김·504는 등록 여부 미확인으로 안내한다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const created = {
    type: 'tech' as const,
    code: 'S0002',
    name: '유효한 이름',
    category: '언어',
    aliasCount: 0,
    changeId: 'change-2',
  }
  vi.mocked(createMaster)
    .mockReset()
    .mockRejectedValueOnce(
      Object.assign(new AxiosError('gateway timeout'), { response: { status: 504 } }),
    )
    .mockResolvedValue(created)
  vi.mocked(getMasters)
    .mockReset()
    .mockResolvedValue({
      entries: [{ ...created, code: 'S0001', name: '기존 기술' }],
      total: 1,
      counts: {},
      page: 0,
      size: 200,
    })
  const onCreated = vi.fn()
  try {
    await act(async () =>
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(MasterAddPanel, {
            type: 'tech',
            initialName: '가'.repeat(101),
            onClose: vi.fn(),
            onCreated,
          }),
        ),
      ),
    )
    const name = container.querySelector<HTMLInputElement>('input[data-autofocus]')!
    const category = container.querySelector('select')!
    await vi.waitFor(() => expect(category.querySelector('option[value="언어"]')).not.toBeNull())
    act(() => {
      category.value = '언어'
      category.dispatchEvent(new Event('change', { bubbles: true }))
    })
    const submit = container.querySelector<HTMLButtonElement>('button[type=submit]')!
    expect(submit.disabled).toBe(true)
    expect(name.getAttribute('aria-invalid')).toBe('true')
    expect(container.textContent).toContain('이름을 100자 이내로 줄여 주세요.')
    await act(async () => name.form!.requestSubmit())
    expect(createMaster).not.toHaveBeenCalled()

    // 서버의 이름 한도는 코드 포인트 기준. UTF-16에서 두 칸인 글자도 한 글자로 셈.
    const validName = '🙂'.repeat(100)
    act(() => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setValue.call(name, validName)
      name.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(name.hasAttribute('aria-invalid')).toBe(false)
    expect(submit.disabled).toBe(false)
    await act(async () => {
      name.form!.requestSubmit()
      name.form!.requestSubmit()
    })
    await vi.waitFor(() =>
      expect(container.textContent).toContain('등록 여부를 확인하지 못했어요.'),
    )
    expect(createMaster).toHaveBeenCalledOnce()
    expect(onCreated).not.toHaveBeenCalled()

    await act(async () => submit.click())
    await vi.waitFor(() =>
      expect(onCreated).toHaveBeenCalledWith({ created, aliasError: null, savedFirstAlias: null }),
    )
    expect(createMaster).toHaveBeenCalledTimes(2)
    expect(createMaster).toHaveBeenLastCalledWith({
      type: 'tech',
      name: validName,
      category: '언어',
    })
  } finally {
    act(() => root.unmount())
    container.remove()
    client.clear()
    vi.unstubAllGlobals()
  }
})
