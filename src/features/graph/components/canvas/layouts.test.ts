import { describe, expect, it } from 'vitest'

import { CARD_SIZE } from '../../constants'
import type { NodeKind } from '../../types'
import { COLUMN_HEAD_SPACE, withColumnHeadRoom } from './layouts'

const kinds: Record<string, NodeKind> = {
  D1: 'domain',
  C1: 'client',
  C2: 'client',
  P1: 'program',
}
const kindOfId = (id: string) => kinds[id]!
const top = (id: string, y: number) => y - CARD_SIZE[kinds[id]!][1] / 2
const bottom = (id: string, y: number) => y + CARD_SIZE[kinds[id]!][1] / 2

describe('withColumnHeadRoom', () => {
  it('같은 열의 도메인 아래 고객사 사이에 열 이름 자리를 띄움', () => {
    // ELK처럼 16px 틈으로 붙여 놓은 도메인 · 고객사 · 고객사
    const positions = new Map([
      ['D1', { x: 0, y: 22 }],
      ['C1', { x: 0, y: 84 }],
      ['C2', { x: 0, y: 148 }],
    ])
    const result = withColumnHeadRoom(positions, kindOfId)
    const d1 = result.get('D1')!
    const c1 = result.get('C1')!
    const c2 = result.get('C2')!
    expect(d1).toEqual({ x: 0, y: 22 })
    expect(top('C1', c1.y) - bottom('D1', d1.y)).toBeGreaterThanOrEqual(COLUMN_HEAD_SPACE)
    // 같은 종류끼리는 원래 틈 그대로
    expect(top('C2', c2.y) - bottom('C1', c1.y)).toBe(16)
  })

  it('섞여 놓인 종류는 맨 위 카드가 먼저 나온 종류부터 모아 쌓음', () => {
    const positions = new Map([
      ['C1', { x: 0, y: 24 }],
      ['D1', { x: 0, y: 86 }],
      ['C2', { x: 0, y: 150 }],
    ])
    const result = withColumnHeadRoom(positions, kindOfId)
    const order = [...result].sort(([, a], [, b]) => a.y - b.y).map(([id]) => id)
    expect(order).toEqual(['C1', 'C2', 'D1'])
  })

  it('종류가 하나뿐인 열이나 다른 열 카드는 그대로 둠', () => {
    const positions = new Map([
      ['P1', { x: 0, y: 26 }],
      ['C1', { x: 400, y: 24 }],
      ['C2', { x: 400, y: 88 }],
    ])
    expect(withColumnHeadRoom(positions, kindOfId)).toEqual(positions)
  })
})
