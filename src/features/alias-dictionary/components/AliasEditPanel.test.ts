import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import AliasEditPanel from './AliasEditPanel'

const save = vi.fn()
let container: HTMLDivElement
let root: ReturnType<typeof createRoot>

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  save.mockClear()
  container = document.createElement('div')
  root = createRoot(container)
  act(() =>
    root.render(
      createElement(AliasEditPanel, {
        entry: { code: 'R0004', type: 'role', name: 'PMO', category: '관리', aliases: ['PMO'] },
        pending: [],
        findOwner: () => null,
        onClose: vi.fn(),
        onSave: save,
      }),
    ),
  )
})

afterEach(() => {
  act(() => root.unmount())
  vi.unstubAllGlobals()
})

const enterText = (value: string) =>
  act(() => {
    const input = container.querySelector('input')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
const click = (text: string) =>
  act(() => {
    const button = [...container.querySelectorAll('button')].find(
      (item) => item.textContent === text,
    )!
    expect(button.disabled).toBe(false)
    button.click()
  })
it('편집을 연 직후 별칭 하나만 입력해 바로 저장한다', () => {
  enterText('  Infra  PMO  ')
  click('저장')
  expect(save).toHaveBeenCalledExactlyOnceWith(['PMO', 'Infra PMO'])
})

it('추가 버튼과 입력 직후 저장에서 같은 별칭 검사를 적용한다', () => {
  enterText('Infra PMO')
  click('추가')
  expect(container.querySelector('input')!.value).toBe('')
  expect(save).not.toHaveBeenCalled()
  enterText('infra pmo')
  click('저장')
  expect(container.textContent).toContain('이미 들어 있는 별칭')
  expect(save).not.toHaveBeenCalled()
  enterText('  사업  지원  ')
  click('저장')
  expect(save).toHaveBeenCalledExactlyOnceWith(['PMO', 'Infra PMO', '사업 지원'])
})
