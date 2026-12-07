import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import AliasEditPanel from './AliasEditPanel'

it('추가 버튼과 입력 직후 저장에서 같은 별칭 검사를 적용한다', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const container = document.createElement('div')
  const root = createRoot(container)
  const save = vi.fn()
  try {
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
    const input = container.querySelector('input')!
    const enterText = (value: string) =>
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
          input,
          value,
        )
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
    enterText('Infra PMO')
    click('추가')
    expect(input.value).toBe('')
    expect(save).not.toHaveBeenCalled()
    enterText('infra pmo')
    click('저장')
    expect(container.textContent).toContain('이미 들어 있는 별칭')
    expect(save).not.toHaveBeenCalled()
    enterText('  사업  지원  ')
    click('저장')
    expect(save).toHaveBeenCalledExactlyOnceWith(['PMO', 'Infra PMO', '사업 지원'])
  } finally {
    act(() => root.unmount())
    vi.unstubAllGlobals()
  }
})
