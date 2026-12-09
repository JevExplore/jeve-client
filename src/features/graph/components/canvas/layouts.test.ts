import cytoscape from 'cytoscape'
import { describe, expect, it } from 'vitest'

import { CARD_SIZE, cardSizeOf } from '../../constants'
import type { NodeKind } from '../../types'
import {
  COLUMN_HEAD_SPACE,
  edgeLabelGap,
  LABEL_EDGE_GAP,
  ROW_LABEL_EDGE_GAP,
  ROW_LABEL_TEXT_GAP,
  MAX_ROW_ITEMS,
  packColumns,
  packFreeComponents,
  separated,
  type Point,
} from './layouts'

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

describe('packColumns', () => {
  const kind = (id: string): NodeKind =>
    id.startsWith('H')
      ? 'person'
      : id.startsWith('S')
        ? 'skill'
        : id.startsWith('C')
          ? 'client'
          : 'project'

  it('7개까지는 한 줄로, 8개 이상이면 균형 있게 2줄 이상으로 접고 각 줄을 중앙 정렬함', () => {
    // 프로젝트 9개(5+4 2줄), 사람 10개(5+5 2줄), 기술 7개(1줄)
    const projects = Array.from({ length: 9 }, (_, i) => `P${i}`)
    const people = Array.from({ length: 10 }, (_, i) => `H${i}`)
    const skills = Array.from({ length: 7 }, (_, i) => `S${i}`)
    const positions = new Map<string, Point>([
      ...projects.map((id, i) => [id, { x: i * 250, y: 100 }] as const),
      ...people.map((id, i) => [id, { x: i * 200, y: 300 }] as const),
      ...skills.map((id, i) => [id, { x: i * 160, y: 500 }] as const),
    ])

    const result = packColumns(positions, kind, () => [])

    const rowsOf = (ids: string[]) => {
      const byY = new Map<number, number[]>()
      for (const id of ids) {
        const p = result.get(id)!
        byY.set(p.y, [...(byY.get(p.y) ?? []), p.x])
      }
      return [...byY.entries()].sort(([a], [b]) => a - b).map(([, xs]) => xs)
    }

    const projectRows = rowsOf(projects)
    const peopleRows = rowsOf(people)
    const skillRows = rowsOf(skills)

    // 7개 이하(기술)는 1줄, 7개 초과(프로젝트 9개, 사람 10개)는 2줄
    expect(skillRows.map((r) => r.length)).toEqual([7])
    expect(projectRows.map((r) => r.length)).toEqual([5, 4])
    expect(peopleRows.map((r) => r.length)).toEqual([5, 5])
    expect(MAX_ROW_ITEMS).toBe(7)

    // 모든 줄의 가로 중심이 x=0 (중앙 정렬)
    for (const row of [...projectRows, ...peopleRows, ...skillRows]) {
      const center = (Math.min(...row) + Math.max(...row)) / 2
      expect(center).toBeCloseTo(0)
    }
  })

  it('위층 프로젝트의 좌우 순서에 맞춰 아래층 사람들을 왼쪽 · 오른쪽 열에 배치함', () => {
    const people = Array.from({ length: 10 }, (_, i) => `H${i}`)
    const positions = new Map([
      ['PA', { x: 0, y: 100 }],
      ['PB', { x: 1000, y: 100 }],
      ...people.map((id, i) => [id, { x: i * 200, y: 300 }] as const),
    ])
    const result = packColumns(positions, kind, (id) =>
      id.startsWith('H') ? [Number(id.slice(1)) < 5 ? 'PA' : 'PB'] : [],
    )

    expect(result.get('PA')!.x).toBeLessThan(result.get('PB')!.x)
    const leftGroup = people.slice(0, 5).map((id) => result.get(id)!.x)
    const rightGroup = people.slice(5).map((id) => result.get(id)!.x)
    const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length
    // 5열 × 2줄에서 가운데 열(x=0)을 경계로 왼쪽 무리는 왼쪽에, 오른쪽 무리는 오른쪽에 배치됨
    expect(Math.max(...leftGroup)).toBeLessThanOrEqual(Math.min(...rightGroup))
    expect(mean(leftGroup)).toBeLessThan(mean(rightGroup))
  })

  it('위층이 여러 줄로 접히면 아래층은 그 밑으로 간격을 두고 내려감', () => {
    const projects = Array.from({ length: 15 }, (_, i) => `P${i}`)
    const positions = new Map([
      ...projects.map((id, i) => [id, { x: i * 220, y: 100 }] as const),
      ['H0', { x: 0, y: 300 }],
      ['S0', { x: 0, y: 500 }],
    ])
    const result = packColumns(positions, kind, () => [])
    const maxProjectY = Math.max(...projects.map((id) => result.get(id)!.y))
    const projectBottom = maxProjectY + CARD_SIZE.project[1] / 2
    const personTop = result.get('H0')!.y - CARD_SIZE.person[1] / 2
    const personBottom = result.get('H0')!.y + CARD_SIZE.person[1] / 2
    const skillTop = result.get('S0')!.y - CARD_SIZE.skill[1] / 2

    expect(personTop - projectBottom).toBeGreaterThanOrEqual(116 - 1e-6)
    expect(skillTop - personBottom).toBeGreaterThanOrEqual(116 - 1e-6)
  })

  it('같은 종류끼리 협업(WORKED_WITH) 라벨이 있어도 separated 후처리 뒤 2줄 중앙 정렬이 유지됨', () => {
    const people = Array.from({ length: 8 }, (_, i) => `H${i}`)
    const cy = cytoscape({
      headless: true,
      elements: [
        ...people.map((id) => ({ data: { id, kind: 'person' } })),
        {
          data: {
            id: 'E-CO',
            source: 'H0',
            target: 'H1',
            type: 'WORKED_WITH',
            label: '협업',
          },
        },
      ],
    })
    const initial = new Map(people.map((id, i) => [id, { x: i * 200, y: 100 }]))
    const packed = packColumns(
      initial,
      () => 'person',
      () => [],
      new Map<NodeKind, number>([['person', ROW_LABEL_EDGE_GAP]]),
      // 실제 호출처럼 쌍별 틈도 넘김 — H0 · H1은 같은 열 위아래 줄에 놓임
      (a, b) => ([a, b].sort().join() === 'H0,H1' ? ROW_LABEL_EDGE_GAP : undefined),
    )
    const settled = separated(cy, packed, undefined, true)

    // separated 후에도 2줄 그대로 유지되고 각 줄 중심이 x=0
    const byY = new Map<number, number[]>()
    for (const id of people) {
      const p = settled.get(id)!
      const key = Math.round(p.y)
      byY.set(key, [...(byY.get(key) ?? []), p.x])
    }
    const rows = [...byY.values()]
    expect(rows.map((r) => r.length)).toEqual([4, 4])
    for (const row of rows) {
      expect((Math.min(...row) + Math.max(...row)) / 2).toBeCloseTo(0)
      // 줄 배치에서는 자유 배치 라벨 간격(108)이 아니라 짧은 줄 간격으로 붙임 (옆 카드끼리는 협업선이 없어 기본 틈)
      const xs = [...row].sort((a, b) => a - b)
      expect(xs[1]! - xs[0]!).toBeCloseTo(CARD_SIZE.person[0] + ROW_LABEL_TEXT_GAP)
    }
  })
})

describe('packColumns 협업 틈', () => {
  it('협업선으로 이어진 옆 카드 사이만 넓히고 나머지는 기본 틈', () => {
    const people = ['H0', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6']
    const initial = new Map(people.map((id, i) => [id, { x: i * 200, y: 0 }]))
    const linked = (a: string, b: string) =>
      (a === 'H0' && b === 'H1') || (a === 'H1' && b === 'H0') ? ROW_LABEL_EDGE_GAP : undefined
    const packed = packColumns(
      initial,
      () => 'person',
      () => [],
      new Map<NodeKind, number>([['person', ROW_LABEL_EDGE_GAP]]),
      linked,
    )
    const xs = people.map((id) => packed.get(id)!.x)
    const w = CARD_SIZE.person[0]
    expect(xs[1]! - xs[0]!).toBeCloseTo(w + ROW_LABEL_EDGE_GAP)
    for (let i = 2; i < xs.length; i++) {
      expect(xs[i]! - xs[i - 1]!).toBeCloseTo(w + ROW_LABEL_TEXT_GAP)
    }
    expect((xs[0]! + xs.at(-1)!) / 2).toBeCloseTo(0)
  })
})

describe('edgeLabelGap', () => {
  it("줄 배치의 짧은 '협업'만 좁은 틈, 묶음 협업 · 역할 이름 · 자유 배치는 넓은 틈", () => {
    expect(edgeLabelGap('WORKED_WITH', '협업', true)).toBe(ROW_LABEL_EDGE_GAP)
    expect(edgeLabelGap('WORKED_WITH', '협업 · 3명', true)).toBe(LABEL_EDGE_GAP)
    expect(edgeLabelGap('PARTICIPATED_IN', '아키텍트', true)).toBe(LABEL_EDGE_GAP)
    expect(edgeLabelGap('WORKED_WITH', '협업', false)).toBe(LABEL_EDGE_GAP)
    expect(edgeLabelGap('HAS_SKILL', '보유', true)).toBeUndefined()
    expect(edgeLabelGap('PARTICIPATED_IN', '  ', true)).toBeUndefined()
  })

  it("줄 배치 후처리에서 '협업 · 3명' 묶음끼리는 이름이 들어갈 만큼 벌림", () => {
    const cy = cytoscape({
      headless: true,
      elements: [
        { data: { id: 'H0', kind: 'person' } },
        { data: { id: 'H1', kind: 'person' } },
        {
          data: { id: 'E', source: 'H0', target: 'H1', type: 'WORKED_WITH', label: '협업 · 3명' },
        },
      ],
    })
    const w = CARD_SIZE.person[0]
    const close = new Map([
      ['H0', { x: 0, y: 0 }],
      ['H1', { x: w + ROW_LABEL_EDGE_GAP, y: 0 }],
    ])
    const settled = separated(cy, close, undefined, true)
    const gap = settled.get('H1')!.x - settled.get('H0')!.x - w
    expect(gap).toBeGreaterThanOrEqual(LABEL_EDGE_GAP - 1e-6)
  })
})

describe('packFreeComponents', () => {
  it('여러 연결 무리를 동심원 대신 직사각형 줄로 중앙 정렬해 배치하고 서로 겹치지 않음', () => {
    const cy = cytoscape({
      headless: true,
      elements: [
        { data: { id: 'P1', kind: 'project' } },
        { data: { id: 'H1', kind: 'person' } },
        { data: { id: 'E1', source: 'H1', target: 'P1', type: 'PARTICIPATED_IN', label: 'PM' } },
        { data: { id: 'P2', kind: 'project' } },
        { data: { id: 'H2', kind: 'person' } },
        { data: { id: 'E2', source: 'H2', target: 'P2', type: 'PARTICIPATED_IN', label: 'PL' } },
        { data: { id: 'P3', kind: 'project' } },
        { data: { id: 'H3', kind: 'person' } },
        { data: { id: 'E3', source: 'H3', target: 'P3', type: 'PARTICIPATED_IN', label: 'AA' } },
      ],
    })
    const initial = new Map([
      ['P1', { x: 0, y: 0 }],
      ['H1', { x: 0, y: 200 }],
      ['P2', { x: 3000, y: 0 }],
      ['H2', { x: 3000, y: 200 }],
      ['P3', { x: 6000, y: 0 }],
      ['H3', { x: 6000, y: 200 }],
    ])

    const packed = packFreeComponents(cy, initial, 1.6)
    const lefts = [...packed].map(
      ([id, p]) => p.x - CARD_SIZE[cy.getElementById(id).data('kind') as NodeKind][0] / 2,
    )
    const rights = [...packed].map(
      ([id, p]) => p.x + CARD_SIZE[cy.getElementById(id).data('kind') as NodeKind][0] / 2,
    )
    const tops = [...packed].map(
      ([id, p]) => p.y - CARD_SIZE[cy.getElementById(id).data('kind') as NodeKind][1] / 2,
    )
    const bottoms = [...packed].map(
      ([id, p]) => p.y + CARD_SIZE[cy.getElementById(id).data('kind') as NodeKind][1] / 2,
    )
    // 카드 크기까지 포함한 전체 바운딩 박스가 원점(0, 0)에 중앙 정렬되고 폭이 컴팩트하게 줄어듦
    expect((Math.min(...lefts) + Math.max(...rights)) / 2).toBeCloseTo(0)
    expect((Math.min(...tops) + Math.max(...bottoms)) / 2).toBeCloseTo(0)
    expect(Math.max(...rights) - Math.min(...lefts)).toBeLessThan(2000)
  })

  it('가로 화면에서 세로로 지나치게 길쭉한 단일 무리는 가로 방향으로 눕힘', () => {
    const cy = cytoscape({
      headless: true,
      elements: [
        { data: { id: 'A', kind: 'person' } },
        { data: { id: 'B', kind: 'person' } },
        { data: { id: 'C', kind: 'person' } },
        { data: { id: 'D', kind: 'person' } },
        { data: { id: 'E1', source: 'A', target: 'B', type: 'HAS_SKILL', label: '' } },
        { data: { id: 'E2', source: 'B', target: 'C', type: 'HAS_SKILL', label: '' } },
        { data: { id: 'E3', source: 'C', target: 'D', type: 'HAS_SKILL', label: '' } },
      ],
    })
    const tall = new Map([
      ['A', { x: 0, y: 0 }],
      ['B', { x: 0, y: 250 }],
      ['C', { x: 0, y: 500 }],
      ['D', { x: 0, y: 750 }],
    ])

    const packed = packFreeComponents(cy, tall, 1.6)
    const xs = [...packed.values()].map((p) => p.x)
    const ys = [...packed.values()].map((p) => p.y)
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(Math.max(...ys) - Math.min(...ys))
  })
})

describe('cardSizeOf — 긴 기술명 노드 너비', () => {
  it('기술 노드는 이름이 길어질수록 가로 폭이 늘어나고, 줄 · 자유 배치에서 겹치지 않음', () => {
    const shortName = 'Go'
    const longName = 'Amazon Elastic Kubernetes Service'
    const [shortW] = cardSizeOf('skill', shortName)
    const [longW] = cardSizeOf('skill', longName)
    expect(shortW).toBe(CARD_SIZE.skill[0])
    expect(longW).toBeGreaterThan(CARD_SIZE.skill[0] * 2)

    const cy = cytoscape({
      headless: true,
      elements: [
        { data: { id: 'S1', kind: 'skill', name: longName } },
        { data: { id: 'S2', kind: 'skill', name: shortName } },
      ],
    })
    const packed = packColumns(
      new Map([
        ['S1', { x: 0, y: 0 }],
        ['S2', { x: 100, y: 0 }],
      ]),
      () => 'skill',
      () => [],
      new Map(),
      undefined,
      (id) => (id === 'S1' ? longW : shortW),
    )
    const settled = separated(cy, packed, undefined, true)
    const gap = Math.abs(settled.get('S2')!.x - settled.get('S1')!.x) - (longW + shortW) / 2
    expect(gap).toBeGreaterThanOrEqual(16 - 1e-6)
  })
})
