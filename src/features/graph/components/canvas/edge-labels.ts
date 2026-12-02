import type { Core, EdgeSingular } from 'cytoscape'

import { CARD_SIZE } from '../../constants'
import type { NodeKind } from '../../types'

/** 선 이름 글자 크기 px (화면 1배 기준) · 바탕 여백 px */
export const EDGE_LABEL = { size: 13, pad: 2 } as const

/** 화면을 줄여도 선 이름이 작아지지 않게 (확대 1 아래에서는 글자를 그만큼 키움) */
export const labelSizeAt = (zoom: number) => EDGE_LABEL.size / Math.min(zoom, 1)

/**
 * 이름을 먼저 놓아 볼 자리 (고른 노드 → 이웃 방향 비율). 이웃 쪽 —
 * 한 점에서 갈라지는 선은 가운데끼리도 가까워서, 이웃 카드 앞에 붙여야 서로 떨어짐
 */
const PREFER_AT = 0.7

/** 먼저 놓아 본 자리가 막히면 선을 따라 이만큼씩 옮겨 가며 빈자리를 찾음 px (다른 카드 뒤를 지나는 선) */
const STEP = 10

/** 이름과 카드 사이 띄울 간격 px */
const GAP = 4

interface Point {
  x: number
  y: number
}
type Quad = [Point, Point, Point, Point]

let measureCtx: CanvasRenderingContext2D | null = null
function textWidth(text: string, font: string) {
  measureCtx ??= document.createElement('canvas').getContext('2d')
  if (!measureCtx) return text.length * 8
  measureCtx.font = font
  return measureCtx.measureText(text).width
}

const rect = (cx: number, cy: number, w: number, h: number): Quad => [
  { x: cx - w / 2, y: cy - h / 2 },
  { x: cx + w / 2, y: cy - h / 2 },
  { x: cx + w / 2, y: cy + h / 2 },
  { x: cx - w / 2, y: cy + h / 2 },
]

/** 선 방향으로 돌아간 이름 상자 */
function rotated(center: Point, ux: number, uy: number, w: number, h: number): Quad {
  const ax = (ux * w) / 2
  const ay = (uy * w) / 2
  const bx = (-uy * h) / 2
  const by = (ux * h) / 2
  return [
    { x: center.x - ax - bx, y: center.y - ay - by },
    { x: center.x + ax - bx, y: center.y + ay - by },
    { x: center.x + ax + bx, y: center.y + ay + by },
    { x: center.x - ax + bx, y: center.y - ay + by },
  ]
}

/** 두 볼록 사각형이 겹치는지 (분리축) */
function overlaps(a: Quad, b: Quad) {
  for (const quad of [a, b]) {
    for (let i = 0; i < 4; i++) {
      const p = quad[i]
      const q = quad[(i + 1) % 4]
      const nx = q.y - p.y
      const ny = p.x - q.x
      let aMin = Infinity
      let aMax = -Infinity
      let bMin = Infinity
      let bMax = -Infinity
      for (const v of a) {
        const d = v.x * nx + v.y * ny
        aMin = Math.min(aMin, d)
        aMax = Math.max(aMax, d)
      }
      for (const v of b) {
        const d = v.x * nx + v.y * ny
        bMin = Math.min(bMin, d)
        bMax = Math.max(bMax, d)
      }
      if (aMax <= bMin || bMax <= aMin) return false
    }
  }
  return true
}

/** 중심에서 (ux, uy) 방향으로 나갈 때 카드 테두리까지 거리 */
function exitDistance(kind: NodeKind, ux: number, uy: number) {
  const [w, h] = CARD_SIZE[kind]
  const tx = Math.abs(ux) > 1e-6 ? w / 2 / Math.abs(ux) : Infinity
  const ty = Math.abs(uy) > 1e-6 ? h / 2 / Math.abs(uy) : Infinity
  return Math.min(tx, ty)
}

/** 이름을 붙인 선이 모두 만나는 노드 (마우스를 올렸거나 고른 노드) */
function sharedEnd(edges: EdgeSingular[]) {
  const count = new Map<string, number>()
  for (const edge of edges) {
    for (const id of [edge.source().id(), edge.target().id()])
      count.set(id, (count.get(id) ?? 0) + 1)
  }
  for (const [id, n] of count) if (n === edges.length && edges.length > 1) return id
  return null
}

/**
 * 이름 붙인 선마다 카드 · 다른 이름과 안 겹치는 자리를 찾아 `labelAt`(선 시작에서 거리)에 둠.
 * 어디에 놓아도 겹치면 `crowded`로 숨김 — 그 이름은 이웃 노드에 마우스를 올리면 보임
 */
export function placeEdgeLabels(cy: Core, font: string) {
  const edges = cy.edges('.labeled').toArray() as EdgeSingular[]
  if (edges.length === 0) return
  const size = labelSizeAt(cy.zoom())
  const height = size * 1.25 + EDGE_LABEL.pad * 2
  const cards = cy.nodes().map((node) => {
    const [w, h] = CARD_SIZE[node.data('kind') as NodeKind]
    const p = node.position()
    return rect(p.x, p.y, w + GAP * 2, h + GAP * 2)
  })
  const placed: Quad[] = []
  const focus = sharedEnd(edges)

  cy.batch(() => {
    for (const edge of edges) {
      const source = edge.source()
      const target = edge.target()
      const s = source.position()
      const t = target.position()
      const dx = t.x - s.x
      const dy = t.y - s.y
      const length = Math.hypot(dx, dy)
      const ux = length ? dx / length : 1
      const uy = length ? dy / length : 0
      // 카드 테두리 사이 구간에서만 (cytoscape source-text-offset도 시작 카드 테두리부터 잼)
      const start = exitDistance(source.data('kind') as NodeKind, ux, uy)
      const end = length - exitDistance(target.data('kind') as NodeKind, -ux, -uy)
      const span = end - start
      const weight = edge.hasClass('path') ? 600 : 400
      const width =
        textWidth(edge.data('label') ?? '', `${weight} ${size}px ${font}`) + EDGE_LABEL.pad * 2

      const prefer = (focus === target.id() ? 1 - PREFER_AT : PREFER_AT) * span
      /** 선을 따라 step px씩 놓아 보고 처음 빈자리 (그린 자리와 같게 정수 px) */
      const findAlong = (step: number) => {
        const tries: number[] = []
        for (let along = Math.ceil(width / 2); along <= span - width / 2; along += step) {
          tries.push(along)
        }
        tries.sort((a, b) => Math.abs(a - prefer) - Math.abs(b - prefer))
        for (const along of tries) {
          const center = { x: s.x + ux * (start + along), y: s.y + uy * (start + along) }
          const box = rotated(center, ux, uy, width, height)
          if (cards.some((card) => overlaps(box, card))) continue
          if (placed.some((other) => overlaps(box, other))) continue
          placed.push(box)
          return along
        }
        return null
      }
      // 이름이 선 구간 밖으로 나가면 카드에 걸침. 10px씩으로 못 찾으면 좁은 틈일 수 있어 1px씩 한 번 더
      const at = span > width ? (findAlong(STEP) ?? findAlong(1)) : null
      if (at === null) {
        edge.addClass('crowded')
      } else {
        edge.removeClass('crowded')
        if (edge.data('labelAt') !== at) edge.data('labelAt', at)
      }
    }
  })
}
