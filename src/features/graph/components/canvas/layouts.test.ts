import cytoscape from 'cytoscape'
import { describe, expect, it } from 'vitest'

import { CARD_SIZE } from '../../constants'
import type { NodeKind } from '../../types'
import { COLUMN_HEAD_SPACE, LABEL_EDGE_GAP, packPeople, separated } from './layouts'

const kinds: Record<string, NodeKind> = {
  D1: 'domain',
  D2: 'domain',
  C1: 'client',
  C2: 'client',
  P1: 'program',
}
const top = (id: string, y: number) => y - CARD_SIZE[kinds[id]!][1] / 2
const bottom = (id: string, y: number) => y + CARD_SIZE[kinds[id]!][1] / 2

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

describe('packPeople', () => {
  // ELK처럼 사람을 한 줄로 길게 (몇 명은 아래 층으로 빠짐), 프로젝트 둘은 위 줄 양 끝에
  const people = Array.from({ length: 30 }, (_, i) => `H${i}`)
  const kind = (id: string): NodeKind =>
    id.startsWith('H') ? 'person' : id.startsWith('S') ? 'skill' : 'project'
  const positions = new Map([
    ...people.map((id, i) => [id, { x: i * 192, y: i < 2 ? 500 : 300 }] as const),
    ['PA', { x: 0, y: 100 }],
    ['PB', { x: 6000, y: 100 }],
    ['S1', { x: 3000, y: 700 }],
  ])
  // 짝수 번은 PA, 홀수 번은 PB 참여
  const neighborsOf = (id: string) =>
    id.startsWith('H') ? [Number(id.slice(1)) % 2 === 0 ? 'PA' : 'PB'] : []
  const result = packPeople(positions, kind, neighborsOf)
  const [w, h] = CARD_SIZE.person
  const at = (even: boolean) =>
    people.filter((_, i) => (i % 2 === 0) === even).map((id) => result.get(id)!)

  it('사람이 많으면 여러 줄로 접고, 아래 층으로 빠진 사람도 같은 줄로 모음', () => {
    const ys = new Set(people.map((id) => result.get(id)!.y))
    expect(ys).toEqual(new Set([0, 1, 2, 3].map((row) => 300 + row * (h + 16))))
  })

  it('같은 프로젝트 사람끼리 붙여 놓고, 프로젝트를 그 무리 가운데 위로 옮김', () => {
    const xs = (even: boolean) => at(even).map((p) => p.x)
    const a = xs(true)
    const b = xs(false)
    expect(Math.max(...a)).toBeLessThan(Math.min(...b))
    // 무리 안은 카드 폭 + 16 간격으로 촘촘히 (15명 → 4줄 × 4칸)
    expect(Math.max(...a) - Math.min(...a)).toBe(3 * (w + 16))
    expect(result.get('PA')!.x).toBeCloseTo((Math.max(...a) + Math.min(...a)) / 2)
    expect(result.get('PB')!.x).toBeCloseTo((Math.max(...b) + Math.min(...b)) / 2)
  })

  it('사람 줄이 두꺼워진 만큼 아래 줄을 내림', () => {
    expect(result.get('S1')!.y).toBe(700 + 3 * (h + 16) - 200)
  })

  it('위쪽 연결이 없는 인물(기술만 연결)도 한 무리로 모아 여러 줄로 접음', () => {
    const skillOnlyPositions = new Map([
      ...people.map((id, i) => [id, { x: i * 192, y: 300 }] as const),
      ['S1', { x: 2800, y: 500 }],
    ])
    const skillOnly = packPeople(skillOnlyPositions, kind, (id) =>
      id.startsWith('H') ? ['S1'] : people,
    )
    const ys = new Set(people.map((id) => skillOnly.get(id)!.y))
    expect(ys).toEqual(new Set([0, 1, 2, 3].map((row) => 300 + row * (h + 16))))
    const xs = people.map((id) => skillOnly.get(id)!.x)
    // 30명을 4줄 × 8칸으로 배치 → 가로 폭은 7 * (w + 16)
    expect(Math.max(...xs) - Math.min(...xs)).toBe(7 * (w + 16))
  })

  it('묶음별 실제 배치 줄 수에 맞춰 기술 줄을 내림 (17명 4·4·4·4·1 → 실제 2줄)', () => {
    const ids = Array.from({ length: 17 }, (_, i) => `H${i}`)
    const projects = ['P0', 'P1', 'P2', 'P3', 'P4']
    const pos = new Map([
      ...ids.map((id, i) => [id, { x: i * 192, y: 300 }] as const),
      ...projects.map((id, i) => [id, { x: i * 800, y: 100 }] as const),
      ['S1', { x: 1600, y: 500 }],
    ])
    const kindOf = (id: string) =>
      id.startsWith('H') ? 'person' : id.startsWith('P') ? 'project' : 'skill'
    const packed = packPeople(pos, kindOf, (id) =>
      id.startsWith('H') ? [`P${Math.floor(Number(id.slice(1)) / 4)}`] : [],
    )
    // 목표 줄 수(3줄)와 달리 4명 묶음은 2칸 × 2줄로 배치되므로 기술 줄은 1줄 높이(h + 16)만 내려감
    expect(packed.get('S1')!.y).toBe(500 + (h + 16))
  })
})
