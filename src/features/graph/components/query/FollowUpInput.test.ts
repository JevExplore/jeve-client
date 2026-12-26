import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'

import FollowUpInput from './FollowUpInput'

afterEach(() => {
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

it('/ 키로 이어 묻기 입력창에 포커스하고, 글을 쓰는 중이거나 창이 떠 있으면 받지 않는다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  const other = document.createElement('textarea')
  const dialog = document.createElement('dialog')
  document.body.append(host, other, dialog)
  const root = createRoot(host)
  const render = (disabledHint?: string) =>
    act(() =>
      root.render(
        createElement(FollowUpInput, {
          onAsk: () => true,
          disabledHint,
          history: { entries: [], current: null, onPick: vi.fn() },
          historyOpen: false,
          onHistoryOpenChange: vi.fn(),
        }),
      ),
    )
  await render()
  const input = host.querySelector('input')!
  /** 받았으면 true (입력창에 / 글자가 들어가지 않게 막음) */
  const press = (target: Element, init: KeyboardEventInit = {}) =>
    act(
      () =>
        !target.dispatchEvent(
          new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true, ...init }),
        ),
    )

  expect(await press(document.body)).toBe(true)
  expect(document.activeElement).toBe(input)
  // 입력창 안에서는 / 를 그대로 쓸 수 있음
  expect(await press(input)).toBe(false)

  // 비교 체크박스를 누른 뒤에도 됨
  const box = Object.assign(document.createElement('input'), { type: 'checkbox' })
  document.body.append(box)
  box.focus()
  expect(await press(box)).toBe(true)
  expect(document.activeElement).toBe(input)

  other.focus()
  expect(await press(other)).toBe(false)
  other.blur()
  expect(await press(document.body, { metaKey: true })).toBe(false)
  dialog.setAttribute('open', '')
  expect(await press(document.body)).toBe(false)
  dialog.removeAttribute('open')
  await render('이어 물을 수 없는 결과예요')
  expect(await press(document.body)).toBe(false)
  expect(host.querySelector('kbd')).toBeNull()
  await act(() => root.unmount())
})
