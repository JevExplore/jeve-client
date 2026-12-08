import { describe, expect, it } from 'vitest'

import { peopleCount, summarizePeople } from './query-history'

describe('peopleCount', () => {
  it('전체 수가 더 많으면 전체 중 보이는 수', () => {
    expect(peopleCount(5, 58)).toBe('58명 중 5명')
  })

  it('같거나 전체 수를 모르면 보이는 수만', () => {
    expect(peopleCount(5, 5)).toBe('5명')
    expect(peopleCount(5, null)).toBe('5명')
  })
})

describe('summarizePeople', () => {
  it('이름은 세 명까지, 나머지는 외 N명', () => {
    expect(summarizePeople(['가', '나', '다', '라', '마'], 58)).toBe(
      '58명 중 5명 · 가, 나, 다 외 2명',
    )
  })

  it('아무도 없으면 맞는 사람이 없음', () => {
    expect(summarizePeople([], 0)).toBe('0명 · 맞는 사람이 없어요')
    expect(summarizePeople([], null)).toBe('0명 · 맞는 사람이 없어요')
  })

  it('목록은 비었어도 전체 수가 있으면 전체 중 0명', () => {
    expect(summarizePeople([], 3)).toBe('3명 중 0명')
  })
})
