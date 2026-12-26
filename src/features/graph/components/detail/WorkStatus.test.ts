import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import WorkStatus from './WorkStatus'

/** 화면 낭독기에만 읽히는 글자는 빼고 봄 */
const textOf = (busy: string | null | undefined, projects: string[] = [], nextStart?: string) =>
  renderToStaticMarkup(createElement(WorkStatus, { busy, projects, nextStart }))
    .replace(/<span class="sr-only">.*?<\/span>/, '')
    .replace(/<[^>]+>/g, '')

it('투입 중이면 언제까지 무엇을 하는지 보여 준다', () => {
  expect(textOf('2027-03까지 투입 예정', ['가상 사업'])).toBe('투입 중2027-03까지가상 사업')
  expect(
    textOf('2027-03까지 투입 예정', ['가상 사업', '다른 사업', '또 다른 사업'], '2027-05'),
  ).toBe('투입 중2027-03까지가상 사업 외 2건')
  expect(textOf('투입 중', ['가상 사업'])).toBe('투입 중종료일 미정가상 사업')
})

it('하는 일이 없으면 투입 가능, 잡힌 일이 있으면 언제부터인지도 보여 준다', () => {
  expect(textOf(null)).toBe('투입 가능지금 하는 프로젝트 없음')
  expect(textOf(null, [], '2027-01')).toBe('투입 가능2027-01부터 투입 예정')
})

it('서버가 값을 안 주면 아무것도 안 보여 준다', () => {
  expect(textOf(undefined)).toBe('')
})
