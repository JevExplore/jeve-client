import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'

import { useCompareSelection, type CompareSelection } from './useCompareSelection'

afterEach(() => vi.unstubAllGlobals())

it('다섯 명이 차면 더 담지 않고 알리고, 한 명을 빼면 다시 담는다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  let selection!: CompareSelection
  function Probe() {
    selection = useCompareSelection()
    return null
  }
  const root = createRoot(document.createElement('div'))
  await act(() => root.render(createElement(Probe)))
  const toggle = (id: string) => act(() => selection.toggle({ id, name: id }))
  const ids = () => selection.people.map(({ id }) => id).join('')
  for (const id of 'ABCDE') await toggle(id)
  expect([ids(), selection.full, selection.blocked]).toEqual(['ABCDE', true, false])
  await toggle('F')
  expect([ids(), selection.blocked]).toEqual(['ABCDE', true])
  await toggle('B')
  expect([ids(), selection.full, selection.blocked]).toEqual(['ACDE', false, false])
  await toggle('F')
  expect(ids()).toBe('ACDEF')
  await act(() => root.unmount())
})
