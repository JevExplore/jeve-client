import { describe, expect, it } from 'vitest'

import { summarizePeople } from './query-history'

describe('summarizePeople', () => {
  it('이름은 세 명까지, 나머지는 외 N명', () => {
    expect(summarizePeople(['가', '나', '다', '라', '마'])).toBe('5명 · 가, 나, 다 외 2명')
    expect(summarizePeople(['가', '나'])).toBe('2명 · 가, 나')
  })

  it('필터로 다 숨겼으면 가려졌다고 표시', () => {
    expect(summarizePeople([])).toBe('0명 · 필터에 모두 가려졌어요')
  })
})
