import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import WorkBadge from './WorkBadge'
import { nearPeopleOf, workUntil } from './work-status'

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

it('조건이 하나만 안 맞는 사람도 서버가 이력을 읽었을 때만 투입 가능으로 본다', () => {
  const near = (busy: string | null) => ({ personId: 'V1', missing: '0.tech', busy })
  const busyOf = (...people: ReturnType<typeof near>[]) =>
    nearPeopleOf({ status: 'ready', sessionId: 's', near: people }).map(({ busy }) => busy)
  expect(busyOf(near(null))).toEqual([undefined])
  // 추천 이유가 없어도 투입 중인 사람이 있으면 이력을 읽은 것
  expect(busyOf(near(null), near('투입 중'))).toEqual([null, '투입 중'])
})
