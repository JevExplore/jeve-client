import { describe, expect, it } from 'vitest'

import { BADGE_PEOPLE } from '../constants'
import { badgeInitials } from './paint-badge'

describe('badgeInitials', () => {
  it('영문 이름의 성과 이름 앞 글자를 대문자로 이어 붙임', () => {
    expect(badgeInitials('HONG Gildong')).toBe('HG')
    expect(badgeInitials('  hong   gildong ')).toBe('HG')
  })

  it('사원증에 나오는 사람은 모두 두 글자', () => {
    for (const { en } of BADGE_PEOPLE) expect(badgeInitials(en)).toMatch(/^[A-Z]{2}$/)
  })
})
