import cytoscape from 'cytoscape'
import { describe, expect, it } from 'vitest'

import { CARD_SIZE } from '../../constants'
import type { NodeKind } from '../../types'
import { COLUMN_HEAD_SPACE, LABEL_EDGE_GAP, separated, withColumnHeadRoom } from './layouts'

const kinds: Record<string, NodeKind> = {
  D1: 'domain',
  D2: 'domain',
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
    // 도메인이 있던 자리는 빈칸으로 남기지 않음
    expect(top('C2', result.get('C2')!.y) - bottom('C1', result.get('C1')!.y)).toBe(16)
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

describe('separated', () => {
  const cy = cytoscape({
    headless: true,
    elements: Object.entries(kinds).map(([id, kind]) => ({ data: { id, kind } })),
  })
  // 도메인 카드 18px 아래에 고객사 카드를 끌어다 놓음 (카드 틈 16px은 넘지만 고객사 이름 자리는 모자람)
  const positions = new Map([
    ['D1', { x: 0, y: 22 }],
    ['C1', { x: 0, y: 86 }],
  ])

  it('열 배치면 놓은 카드는 두고 위 카드를 열 이름 자리만큼 비킴', () => {
    const result = separated(cy, positions, new Set(['D1']), true)
    expect(result.get('C1')).toEqual({ x: 0, y: 86 })
    const d1 = result.get('D1')!
    expect(top('C1', 86) - bottom('D1', d1.y)).toBeGreaterThanOrEqual(COLUMN_HEAD_SPACE - 1e-6)
  })

  it('열 이름이 붙지 않는 카드는 카드 틈만 지켜서 제자리에 돌아옴', () => {
    // 맨 위 고객사(C2) 아래 도메인 두 장 사이로 고객사(C1)를 다시 켬 — C1에는 열 이름이 없음
    const restored = new Map([
      ['C2', { x: 0, y: -100 }],
      ['D1', { x: 0, y: 22 }],
      ['C1', { x: 0, y: 84 }],
      ['D2', { x: 0, y: 150 }],
    ])
    expect(separated(cy, restored, new Set(['C1']), true).get('C1')).toEqual({ x: 0, y: 84 })
  })

  it('열 배치가 아니면 카드 틈만 지킴', () => {
    expect(separated(cy, positions, new Set(['D1']), false)).toEqual(positions)
  })

  it('라벨이 붙는 선으로 연결된 카드는 글씨가 보일 간격만큼 밀어냄', () => {
    const linkedCy = cytoscape({
      headless: true,
      elements: [
        { data: { id: 'PR1', kind: 'project' } },
        { data: { id: 'U1', kind: 'person' } },
        { data: { id: 'S1', kind: 'skill' } },
        {
          data: {
            id: 'E1',
            source: 'U1',
            target: 'PR1',
            type: 'PARTICIPATED_IN',
            label: '아키텍트',
          },
        },
        { data: { id: 'E2', source: 'U1', target: 'S1', type: 'HAS_SKILL', label: '' } },
      ],
    })
    // 프로젝트와 사람을 30px 틈으로 가까이 끌어 놓음 → LABEL_EDGE_GAP 이상 밀려나야 함
    const close = new Map([
      ['PR1', { x: 0, y: 0 }],
      ['U1', { x: 0, y: (CARD_SIZE.project[1] + CARD_SIZE.person[1]) / 2 + 30 }],
      ['S1', { x: 400, y: 0 }],
    ])
    const result = separated(linkedCy, close, new Set(['U1']), false)
    const gap =
      result.get('U1')!.y -
      CARD_SIZE.person[1] / 2 -
      (result.get('PR1')!.y + CARD_SIZE.project[1] / 2)
    expect(gap).toBeGreaterThanOrEqual(LABEL_EDGE_GAP - 1e-6)
  })
})
