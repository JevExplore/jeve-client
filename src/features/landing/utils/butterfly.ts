import { BURST, KEEP, LANDING_NODES } from '../constants'
import type {
  Bounds,
  Box,
  Burst,
  ButterflyData,
  ButterflyModel,
  ButterflyPoint,
  LandingNode,
  ScreenPoint,
} from '../types'
import { clamp01, hash } from './math'

/** 점 색은 선형 값이라 화면에 맞게 감마를 씌움 */
const toByte = (v: number) => Math.min(255, Math.round(Math.pow(Math.max(0, v), 1 / 2.15) * 255))

/** 노드마다 (bx, by)에 가장 가까운, 아직 안 쓴 점을 고름 */
function snapNodes(
  pts: ButterflyPoint[],
  candidates: number[],
  nodes: LandingNode[],
  target: (node: LandingNode) => [number, number],
  used = new Set<number>(),
  start: Record<string, number> = {},
) {
  const result = { ...start }
  for (const node of nodes) {
    const [bx, by] = target(node)
    let best = result[node.id] ?? candidates[0] ?? 0
    let bestD2 = Infinity
    for (const i of candidates) {
      if (used.has(i)) continue
      const d2 = (pts[i].x - bx) ** 2 + (pts[i].y - by) ** 2
      if (d2 < bestD2) {
        bestD2 = d2
        best = i
      }
    }
    used.add(best)
    result[node.id] = best
  }
  return result
}

/** JSON 점을 가운데로 옮기고, 날아갈 방향 · 노드 자리를 한 번 계산 */
export function buildButterfly(data: ButterflyData): ButterflyModel {
  const { count, positions: pos, colors: col } = data
  let cx = 0
  let cy = 0
  let cz = 0
  for (let i = 0; i < count; i++) {
    cx += pos[i * 3]
    cy += pos[i * 3 + 1]
    cz += pos[i * 3 + 2]
  }
  cx /= count
  cy /= count
  cz /= count

  const pts: ButterflyPoint[] = Array.from({ length: count }, (_, i) => {
    const x = pos[i * 3] - cx
    const y = pos[i * 3 + 1] - cy
    // 몸통 바깥쪽 + 크게 소용돌이 — 확대가 아니라 흩어졌다 모이는 느낌
    const len = Math.hypot(x, y) || 1
    const ang = hash(i * 3 + 1) * Math.PI * 2
    const dx = (x / len) * 0.55 + Math.cos(ang)
    const dy = (y / len) * 0.55 + Math.sin(ang)
    const dl = Math.hypot(dx, dy) || 1
    return {
      x,
      y,
      z: pos[i * 3 + 2] - cz,
      r: toByte(col[i * 3]),
      g: toByte(col[i * 3 + 1]),
      b: toByte(col[i * 3 + 2]),
      keepRank: ((i * 7919) % count) / count,
      delay: hash(i * 3 + 3),
      dirX: dx / dl,
      dirY: dy / dl,
      amp: 0.35 + 0.65 * Math.pow(hash(i * 3 + 2), 0.7),
    }
  })

  const bounds: Bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
  for (const pt of pts) {
    bounds.minX = Math.min(bounds.minX, pt.x)
    bounds.maxX = Math.max(bounds.maxX, pt.x)
    bounds.minY = Math.min(bounds.minY, pt.y)
    bounds.maxY = Math.max(bounds.maxY, pt.y)
  }
  // 왼쪽 → 오른쪽으로 날아가니 뒤쪽(왼쪽) 가장자리가 조금 늦게 출발
  for (const pt of pts) {
    const xn = (pt.x - bounds.minX) / Math.max(0.001, bounds.maxX - bounds.minX)
    pt.delay = clamp01((1 - xn) * 0.75 + pt.delay * 0.25)
  }

  // 날개 펼친 방향 (주축)
  let sxx = 0
  let syy = 0
  let sxy = 0
  for (const pt of pts) {
    sxx += pt.x * pt.x
    syy += pt.y * pt.y
    sxy += pt.x * pt.y
  }
  const spanAng = 0.5 * Math.atan2(2 * sxy, sxx - syy)

  const visible = pts.flatMap((pt, i) => (pt.keepRank <= KEEP.node ? [i] : []))
  const nodePoint = snapNodes(pts, visible, LANDING_NODES, (n) => [n.targetBx, n.targetBy])
  // 둘째 장면: 돋보기를 피해 옮긴 노드만 다시 고르고, 나머지는 셋째 장면 자리 그대로
  const moved = LANDING_NODES.filter((n) => n.inPage2 && n.page2Bx !== undefined)
  const kept = LANDING_NODES.filter((n) => n.inPage2 && n.page2Bx === undefined)
  const nodePointP2 = snapNodes(
    pts,
    visible,
    moved,
    (n) => [n.page2Bx ?? n.targetBx, n.page2By ?? n.targetBy],
    new Set(kept.map((n) => nodePoint[n.id])),
    nodePoint,
  )

  return {
    pts,
    bounds,
    spanUx: Math.cos(spanAng),
    spanUy: Math.sin(spanAng),
    nodePoint,
    nodePointP2,
  }
}

/** 나비 전체(실제 경계 상자)가 box 안에 들어가는 배율 · 가운데 */
export function fitBounds(b: Bounds, box: Box, margin = 1.06, minScale = 40) {
  const bw = Math.max(0.001, b.maxX - b.minX) * margin
  const bh = Math.max(0.001, b.maxY - b.minY) * margin
  const scale = Math.max(
    minScale,
    Math.min((box.right - box.left) / bw, (box.bottom - box.top) / bh),
  )
  return {
    scale,
    ox: (box.left + box.right) / 2 - ((b.minX + b.maxX) / 2) * scale,
    oy: (box.top + box.bottom) / 2 + ((b.minY + b.maxY) / 2) * scale,
  }
}

/** stage 안에서 el의 왼쪽 거리 (스크롤에 따라 옮기는 transform은 빼고) */
export function offsetLeftIn(el: HTMLElement, stage: HTMLElement) {
  let x = 0
  let node: HTMLElement | null = el
  while (node && node !== stage) {
    x += node.offsetLeft
    node = node.offsetParent as HTMLElement | null
  }
  return x
}

/** stage 안에서 el의 위쪽 거리 (transform은 빼고) */
export function offsetTopIn(el: HTMLElement, stage: HTMLElement) {
  let y = 0
  let node: HTMLElement | null = el
  while (node && node !== stage) {
    y += node.offsetTop
    node = node.offsetParent as HTMLElement | null
  }
  return y
}

/** 묶음 선 시간 (누름 · 저절로) */
export function burstTiming(burst: Pick<Burst, 'slow' | 'targets'>) {
  if (!burst.slow) {
    return {
      draw: BURST.draw,
      stagger: 0,
      hold: BURST.hold,
      fade: BURST.fade,
      total: BURST.draw + BURST.hold + BURST.fade,
    }
  }
  const stagger = BURST.slowStagger * Math.max(0, burst.targets.length - 1)
  return {
    draw: BURST.slowDraw,
    stagger: BURST.slowStagger,
    hold: BURST.slowHold,
    fade: BURST.slowFade,
    total: BURST.slowDraw + stagger + BURST.slowHold + BURST.slowFade,
  }
}

/**
 * origin 점에서 여러 방향의 실제 이웃 점 2~5개로 뻗는 묶음 (누름 · 저절로 같이 씀)
 * 둘레를 6칸으로 나눠 칸마다 가까운 점 하나씩 고르고, 칸 순서를 섞어 방향이 매번 다르게
 */
export function makeBurst(
  pts: ButterflyPoint[],
  projected: ScreenPoint[],
  originIdx: number,
  id: number,
  slow: boolean,
): Burst | null {
  const origin = projected[originIdx]
  if (!origin) return null
  const sectorCount = 6
  const angleOffset = Math.random() * Math.PI * 2
  const sectors: { idx: number; dist: number }[][] = Array.from({ length: sectorCount }, () => [])
  for (let i = 0; i < projected.length; i++) {
    if (i === originIdx || pts[i].keepRank > KEEP.hero) continue
    const dx = projected[i].sx - origin.sx
    const dy = projected[i].sy - origin.sy
    const dist = Math.hypot(dx, dy)
    if (dist < BURST.minReach || dist > BURST.maxReach) continue
    const shifted = (Math.atan2(dy, dx) + angleOffset + Math.PI * 4) % (Math.PI * 2)
    sectors[Math.floor((shifted / (Math.PI * 2)) * sectorCount) % sectorCount].push({
      idx: i,
      dist,
    })
  }
  const filled = sectors.filter((s) => s.length > 0).map((s) => s.sort((a, b) => a.dist - b.dist))
  for (let i = filled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[filled[i], filled[j]] = [filled[j], filled[i]]
  }
  const targetCount = 2 + Math.floor(Math.random() * 4)
  const targets = filled
    .slice(0, targetCount)
    .map((sector) => sector[Math.floor(Math.random() * Math.min(sector.length, 6))].idx)
  if (targets.length === 0) return null
  return { id, originIdx, targets, createdAt: performance.now(), slow }
}
