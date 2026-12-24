import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'

import type { CanvasNode } from '../../../utils/looks'
import NodeCard from '../cards/NodeCard'
import LayerNodeChip from './LayerNodeChip'

afterEach(() => vi.unstubAllGlobals())

const node = (compared: boolean) =>
  ({
    id: 'V1',
    name: '가상일',
    kind: 'person',
    card: 'result',
    look: 'dim',
    compared,
  }) as CanvasNode

it('2.5D에서도 Shift를 누르고 눌렀는지 알리고, 담은 사람은 두 배치 모두 체크로 표시한다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const onTap = vi.fn()
  const render = (compared: boolean) =>
    act(() =>
      root.render([
        createElement(LayerNodeChip, {
          key: 'chip',
          node: node(compared),
          hovered: false,
          muted: false,
          dense: false,
          showName: true,
          onTap,
          onHover: vi.fn(),
          onUnhover: vi.fn(),
        }),
        createElement(NodeCard, { key: 'card', node: node(compared) }),
      ]),
    )
  await render(false)
  expect(host.querySelectorAll('[data-compared]')).toHaveLength(0)
  // 담기만 바뀌어도 다시 그림
  await render(true)
  expect(host.querySelectorAll('[data-compared]')).toHaveLength(2)
  const chip = host.firstElementChild!
  chip.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
  chip.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  expect(onTap.mock.calls).toEqual([
    ['V1', true],
    ['V1', false],
  ])
  await act(() => root.unmount())
  host.remove()
})
