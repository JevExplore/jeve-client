import type { Core } from 'cytoscape'
import { describe, expect, it } from 'vitest'

import { fittedViewport } from './viewport'

type Box = { x1: number; y1: number; x2: number; y2: number }

/** fittedViewport가 쓰는 것만 흉내 낸 Cytoscape (캔버스 없이 크기 · 노드 상자만) */
function fakeCy(width: number, height: number, nodes: Record<string, Box>): Core {
  const collection = (ids: string[]) => {
    const self = {
      length: ids.length,
      ids,
      nonempty: () => ids.length > 0,
      merge(other: { ids: string[] }) {
        ids.push(...other.ids)
        return self
      },
      boundingBox() {
        const boxes = ids.map((id) => nodes[id]!)
        const x1 = Math.min(...boxes.map((b) => b.x1))
        const y1 = Math.min(...boxes.map((b) => b.y1))
        const x2 = Math.max(...boxes.map((b) => b.x2))
        const y2 = Math.max(...boxes.map((b) => b.y2))
        return { x1, y1, x2, y2, w: x2 - x1, h: y2 - y1 }
      },
      position() {
        const b = nodes[ids[0]!]!
        return { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 }
      },
    }
    return self
  }
  return {
    width: () => width,
    height: () => height,
    nodes: () => collection(Object.keys(nodes)),
    collection: () => collection([]),
    getElementById: (id: string) => collection(nodes[id] ? [id] : []),
  } as unknown as Core
}

/** 가로로 좁고 세로로 긴 그래프 (줄 배치처럼 높이에 맞춰짐) */
const TALL = { a: { x1: 0, y1: 0, x2: 200, y2: 1000 } }
const screenY = (y: number, v: { zoom: number; pan: { y: number } }) => y * v.zoom + v.pan.y

describe('fittedViewport 위 여백 topRoom', () => {
  const insets = { top: 100, right: 0, bottom: 100, left: 0 }

  it('열 이름이 topRoom 안에 들어가면 노드만으로 높이를 채움', () => {
    const v = fittedViewport(fakeCy(1000, 700, TALL), {
      insets: { ...insets, topRoom: 16 },
      focusIds: [],
      headSpace: 30,
    })
    // 쓸 수 있는 높이 500 / 노드 높이 1000
    expect(v.zoom).toBeCloseTo(0.5)
    expect(screenY(0, v)).toBeCloseTo(100)
    expect(screenY(1000, v)).toBeCloseTo(600)
  })

  it('열 이름이 topRoom을 넘으면 넘는 만큼만 더 비우고 열 이름 위 끝은 top - topRoom', () => {
    const v = fittedViewport(fakeCy(1000, 700, TALL), {
      insets: { ...insets, topRoom: 5 },
      focusIds: [],
      headSpace: 30,
    })
    expect(v.zoom).toBeCloseTo(505 / 1030)
    expect(screenY(-30, v)).toBeCloseTo(95)
    expect(screenY(1000, v)).toBeCloseTo(600)
  })

  it('topRoom이 없으면 열 이름까지 여백 안에 둠 (기존 동작)', () => {
    const v = fittedViewport(fakeCy(1000, 700, TALL), { insets, focusIds: [], headSpace: 30 })
    expect(v.zoom).toBeCloseTo(500 / 1030)
    expect(screenY(-30, v)).toBeCloseTo(100)
    expect(screenY(1000, v)).toBeCloseTo(600)
  })
})

describe('fittedViewport 좁은 캔버스', () => {
  it('여백 합이 캔버스 높이를 넘어도 배율이 0보다 크고 유한함', () => {
    const v = fittedViewport(fakeCy(800, 400, TALL), {
      insets: { top: 250, right: 0, bottom: 200, left: 0, topRoom: 16 },
      focusIds: [],
      headSpace: 30,
    })
    expect(Number.isFinite(v.zoom)).toBe(true)
    expect(v.zoom).toBeGreaterThan(0)
    expect(Number.isFinite(v.pan.x)).toBe(true)
    expect(Number.isFinite(v.pan.y)).toBe(true)
  })

  it('노드 상자 높이가 0이어도 배율이 무한대가 되지 않음', () => {
    const v = fittedViewport(fakeCy(800, 600, { a: { x1: 0, y1: 0, x2: 100, y2: 0 } }), {
      insets: { top: 100, right: 0, bottom: 100, left: 0 },
      focusIds: [],
      headSpace: 0,
    })
    expect(Number.isFinite(v.zoom)).toBe(true)
  })
})
