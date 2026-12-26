import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import WorkBadge from './WorkBadge'
import { workUntil } from './work-status'

it('모르는 상태는 투입 가능으로 보이지 않는다', () => {
  const textOf = (busy?: string | null) =>
    renderToStaticMarkup(createElement(WorkBadge, { busy })).replace(/<[^>]+>/g, '')
  expect(textOf('2027-03까지 투입 예정')).toBe('투입 중')
  expect(textOf(null)).toBe('투입 가능')
  expect(textOf()).toBe('')
})

it('끝나는 때를 알 때만 뽑는다', () => {
  expect(workUntil('2027-03까지 투입 예정')).toBe('2027-03까지')
  expect(workUntil('투입 중')).toBeNull()
  expect(workUntil(null)).toBeNull()
})
