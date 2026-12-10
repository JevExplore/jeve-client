import type { GraphEdge, GraphNode, NodeKind } from '../../../types'

/** 2.5D 층 — 위에서부터 도메인 · 고객사 / 사업 · 프로젝트 / 인재 / 기술 */
export type LayerId = 'org' | 'work' | 'people' | 'skill'

export const LAYERS: { id: LayerId; label: string; kinds: NodeKind[] }[] = [
  { id: 'org', label: '도메인 · 고객사', kinds: ['domain', 'client'] },
  { id: 'work', label: '사업 · 프로젝트', kinds: ['program', 'project'] },
  { id: 'people', label: '인재', kinds: ['person'] },
  { id: 'skill', label: '기술', kinds: ['skill'] },
]

/**
 * 층 높이 (월드 좌표 y) — 층 사이 간격을 넉넉히 둬 비스듬히 볼 때도 위아래 층 칩이 겹치지 않게
 */
export const LAYER_Y: Record<LayerId, number> = {
  org: 240,
  work: 0,
  people: -240,
  skill: -480,
}

const LAYER_OF: Record<NodeKind, LayerId> = {
  domain: 'org',
  client: 'org',
  program: 'work',
  project: 'work',
  person: 'people',
  skill: 'skill',
}

export const layerOf = (kind: NodeKind) => LAYER_OF[kind]

export interface Point3 {
  x: number
  y: number
  z: number
}

interface LayeredLayout {
  positions: Map<string, Point3>
  /** 층 판 크기의 절반 (x · z) */
  halfX: number
  halfZ: number
}

/**
 * 같은 층 이름표 사이 앞뒤(z) 간격 · 옆(x) 여백
 * 카드들이 너무 멀리 떨어지지 않게 촘촘히 붙여 가독 크기를 키움
 */
const GAP_Z = 62
const WORK_GAP_Z = 56
const GAP_X = 14
/** 도메인과 그 옆 고객사 사이 가로 틈 (같은 줄이라 GAP_X보다 조금 넉넉히) */
const DOMAIN_GAP_X = 28

/** 묶음 카드면 그 묶음 이름 (LayerNodeChip이 보여 주는 글자) */
type LayoutNode = GraphNode & { cluster?: { hubName: string } }

/** 층 카드가 이보다 많으면 밀집 층 (그릴 때 덜 키움 — layered-scene chipScale) */
export const DENSE_LAYER_THRESHOLD = 12
/**
 * 그릴 때 카드가 제 자리(labelWidth)보다 커지는 최대 배율 — layered-scene chipScale과 맞춤.
 * 카드 적은 층은 글자가 읽히게 1.45배, 밀집 층은 1.12배. 배치는 이만큼 자리를 잡아 화면에서 옆 카드와 안 겹치게
 */
export const DRAWN_SCALE = { sparse: 1.45, dense: 1.12 } as const

/** 화면에 그려지는 카드 폭 (월드 좌표) — 배치 · 맞춤이 자리를 잡을 때 씀. 카드 크기 자체는 바꾸지 않음 */
export function drawnWidth(node: LayoutNode, dense: boolean) {
  return labelWidth(node) * (dense ? DRAWN_SCALE.dense : DRAWN_SCALE.sparse)
}

/** 이름표 너비 어림 (px ≈ 월드 좌표) — 한글 한 자 11, 표시 · 여백 36, 묶음 수 표시 28, 최대 176 (기술은 이름 전체를 보여서 상한 없음) */
export function labelWidth(node: LayoutNode) {
  const text = node.cluster?.hubName ?? node.name
  const width = text.length * 11 + 36 + (node.cluster ? 28 : 0)
  return node.kind === 'skill' && !node.cluster ? width : Math.min(176, width)
}

/** 고객사 무리 격자 사이 가로 · 앞뒤 여백 */
const CLIENT_GROUP_GAP_X = 32
const CLIENT_GROUP_GAP_Z = 44
/** 한 고객사 무리 격자의 최대 가로 카드 수 */
const MAX_WORK_GROUP_COLS = 7
/** 판을 넓히는 몫 — 전체 맞춤은 이만큼 빼고 잡아서, 판만 커지고 카드 크기는 그대로 */
export const PLANE_GROW = { x: 24, z: 32 }
/** 판 가장자리와 맨 바깥 카드 사이 여백 (월드 좌표) */
const PLANE_PAD = { x: 32 + PLANE_GROW.x, z: 40 + PLANE_GROW.z }

/** 한 자리에 모인 인재 격자 — 가로:세로 칸 수 비율(이름표가 옆으로 길어 가로로 넓게) · 가로 칸 상한. 줄 간격은 GAP_Z 이상 (밀어내기에 안 걸리게) */
const CROWD_ASPECT = 2.4
const CROWD_MAX_COLS = 8
/** 격자 칸 여유 — 멀리서 보면 이름표가 배율만큼 줄지 않아서(글자 하한) 이름표 폭보다 넉넉히 띄움 */
const CROWD_ROOM = { x: 1.6, z: 1.7 }
const NO_CLIENT = '__none__'

/** 프로젝트 · 사업이 어느 고객사 무리에 들지 — 속성의 고객사, 없으면 고객사 선, 단계는 사업을 거쳐 찾음 */
function clientKeys(nodes: GraphNode[], edges: GraphEdge[]) {
  const viaEdge = new Map<string, string>()
  for (const edge of edges) if (edge.type === 'FOR_CLIENT') viaEdge.set(edge.source, edge.target)
  const keyOf = new Map<string, string>()
  for (const node of nodes) {
    if (node.kind === 'project' || node.kind === 'program') {
      const key = node.attrs.client?.id ?? viaEdge.get(node.id)
      if (key) keyOf.set(node.id, key)
    }
  }
  for (const edge of edges) {
    if (edge.type === 'IN_PROGRAM' && !keyOf.has(edge.source)) {
      const key = keyOf.get(edge.target)
      if (key) keyOf.set(edge.source, key)
    }
  }
  return keyOf
}

/**
 * 한 층 노드를 같은 크기 칸에 맞춰 놓음 — 각자 지금 자리(이어진 위층 가운데)에서 가장 가까운 빈 칸으로
 * 칸 폭은 보통 이름표 기준, 묶음처럼 넓은 이름표는 옆 칸까지 차지함
 * 위층에 안 이어진 노드(loose)는 그다음에 — 같은 층 노드(사람을 펼친 동료 · 협업 묶음)에 이어졌으면 그 노드들 가운데 둘레에,
 * 아무 데도 안 이어졌으면 맨 앞 줄 뒤 가운데에. 순서는 id 순이라 같은 입력이면 같은 결과
 */
function snapToCells(
  list: LayoutNode[],
  loose: string[],
  positions: Map<string, Point3>,
  widthById: Map<string, number>,
  y: number,
  neighbors: Map<string, string[]>,
) {
  if (list.length === 0) return
  // 칸 폭은 보통 이름표 기준 — 묶음 카드만 남았으면 그 폭으로 (없으면 칸이 GAP_X만 남아 세로 한 줄로 쌓임)
  const plain = list.filter((node) => !node.cluster).map((node) => widthById.get(node.id) ?? 0)
  const widths = plain.length > 0 ? plain : list.map((node) => widthById.get(node.id) ?? 0)
  const cellX = Math.max(...widths) * CROWD_ROOM.x + GAP_X
  const cellZ = GAP_Z * CROWD_ROOM.z
  const taken = new Set<string>()
  const key = (ix: number, iz: number) => `${ix}:${iz}`
  const fits = (ix: number, iz: number, span: number) => {
    for (let k = 0; k < span; k++) if (taken.has(key(ix + k, iz))) return false
    return true
  }
  const looseSet = new Set(loose)
  const snapped = new Set<string>()
  const place = (id: string, at: { x: number; z: number }) => {
    const span = Math.max(1, Math.ceil(((widthById.get(id) ?? 0) + GAP_X) / cellX))
    // 칸 단위 거리로 가까운 순 — 바퀴를 넓혀 가며 찾고, 이번 바퀴가 지금 찾은 것보다 멀면 멈춤
    const fx = at.x / cellX - (span - 1) / 2
    const fz = at.z / cellZ
    const cx = Math.round(fx)
    const cz = Math.round(fz)
    const found: { best: { ix: number; iz: number; d: number } | null } = { best: null }
    const visit = (ix: number, iz: number) => {
      if (!fits(ix, iz, span)) return
      const d = (ix - fx) ** 2 + (iz - fz) ** 2
      if (!found.best || d < found.best.d) found.best = { ix, iz, d }
    }
    // 바퀴 둘레 칸만 봄 (위 · 아래 변, 왼 · 오른 변)
    for (let r = 0; r < 200; r++) {
      if (found.best && r - 1 > Math.sqrt(found.best.d)) break
      if (r === 0) {
        visit(cx, cz)
        continue
      }
      for (let ix = cx - r; ix <= cx + r; ix++) {
        visit(ix, cz - r)
        visit(ix, cz + r)
      }
      for (let iz = cz - r + 1; iz <= cz + r - 1; iz++) {
        visit(cx - r, iz)
        visit(cx + r, iz)
      }
    }
    const best = found.best
    if (!best) return
    for (let k = 0; k < span; k++) taken.add(key(best.ix + k, best.iz))
    snapped.add(id)
    positions.set(id, { x: (best.ix + (span - 1) / 2) * cellX, y, z: best.iz * cellZ })
  }
  const ids = list.map((node) => node.id).sort((a, b) => a.localeCompare(b))
  for (const id of ids) {
    const at = positions.get(id)
    if (!looseSet.has(id) && at) place(id, at)
  }
  // 같은 층 노드에만 이어진 노드 — 이어진 노드가 먼저 놓여야 하니 더 놓을 게 없을 때까지 돌림 (동료의 동료도)
  let pending = ids.filter((id) => looseSet.has(id))
  for (let progress = true; progress && pending.length > 0;) {
    progress = false
    pending = pending.filter((id) => {
      const linked = (neighbors.get(id) ?? [])
        .filter((n) => snapped.has(n))
        .map((n) => positions.get(n)!)
      if (linked.length === 0) return true
      place(id, mean(linked))
      progress = true
      return false
    })
  }
  // 아무 데도 안 이어진 노드 — 다 놓인 뒤의 맨 앞 줄 기준 (펼친 무리가 앞으로 늘어나도 그 뒤에)
  if (pending.length === 0) return
  const snappedZs = [...snapped].map((id) => positions.get(id)!.z)
  const frontZ = snappedZs.length > 0 ? Math.max(...snappedZs) : -cellZ * 2
  for (const id of pending) place(id, { x: 0, z: frontZ + cellZ * 2 })
}

/** 같은 층 이름표가 겹치지 않게 밀어냄 (위치는 결정적 — 같은 입력이면 같은 자리) */
function relax(points: (Point3 & { width: number })[], gapZ: number, rounds = 200) {
  for (let round = 0; round < rounds; round++) {
    let moved = false
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const a = points[i]!
        const b = points[j]!
        const dx = b.x - a.x
        const dz = b.z - a.z
        const gapX = (a.width + b.width) / 2 + GAP_X
        const overlapX = gapX - Math.abs(dx)
        const overlapZ = gapZ - Math.abs(dz)
        if (overlapX <= 0 || overlapZ <= 0) continue
        moved = true
        // 덜 겹친 쪽으로 반씩 밀어냄. 같은 자리면 순서로 방향을 정함
        if (overlapZ / gapZ < overlapX / gapX) {
          const push = (overlapZ / 2) * (dz === 0 ? (j % 2 ? 1 : -1) : Math.sign(dz))
          a.z -= push
          b.z += push
        } else {
          const push = (overlapX / 2) * (dx === 0 ? (j % 2 ? 1 : -1) : Math.sign(dx))
          a.x -= push
          b.x += push
        }
      }
    }
    if (!moved) break
  }
}

const mean = (points: Point3[]) => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  z: points.reduce((sum, p) => sum + p.z, 0) / points.length,
})

/**
 * 2.5D 다층 평면 배치
 * - 고객사 무리마다 자리를 잡고, 위층 고객사 바로 아래에 그 고객사의 사업 · 프로젝트를 나선으로 모음
 *   (고객사 노드를 아직 안 펼쳤어도 프로젝트 속성의 고객사로 무리를 나눔)
 * - 인재는 참여한 프로젝트들 가운데 아래에, 기술은 보유한 인재들 가운데 아래에 둠
 */
export function layoutLayers(nodes: LayoutNode[], edges: GraphEdge[]): LayeredLayout {
  const positions = new Map<string, Point3>()
  const byLayer = (layer: LayerId) => nodes.filter((node) => LAYER_OF[node.kind] === layer)
  // 층마다 그려질 카드 폭으로 자리를 잡음 (밀집 층 여부는 layered-scene과 같은 기준)
  const layerCounts = new Map<LayerId, number>()
  for (const node of nodes)
    layerCounts.set(LAYER_OF[node.kind], (layerCounts.get(LAYER_OF[node.kind]) ?? 0) + 1)
  const slotWidth = (node: LayoutNode) =>
    drawnWidth(node, (layerCounts.get(LAYER_OF[node.kind]) ?? 0) > DENSE_LAYER_THRESHOLD)
  const neighbors = new Map<string, string[]>()
  for (const edge of edges) {
    neighbors.set(edge.source, [...(neighbors.get(edge.source) ?? []), edge.target])
    neighbors.set(edge.target, [...(neighbors.get(edge.target) ?? []), edge.source])
  }

  // 1) 고객사 무리별 사업 · 프로젝트 격자 미리 계산 (실제 이름표 폭 + 여백으로 겹침 0 보장)
  const keyOf = clientKeys(nodes, edges)
  const groups = new Map<string, LayoutNode[]>()
  for (const node of byLayer('work')) {
    const key = keyOf.get(node.id) ?? NO_CLIENT
    groups.set(key, [...(groups.get(key) ?? []), node])
  }
  for (const node of nodes)
    if (node.kind === 'client' && !groups.has(node.id)) groups.set(node.id, [])
  const ordered = [...groups.entries()].sort(
    ([ka, a], [kb, b]) => b.length - a.length || ka.localeCompare(kb),
  )

  const workBlocks = ordered.map(([key, list]) => {
    const sorted = [...list].sort(
      (a, b) =>
        Number(b.kind === 'program') - Number(a.kind === 'program') || a.id.localeCompare(b.id),
    )
    if (sorted.length === 0) {
      return {
        key,
        width: 220,
        depth: WORK_GAP_Z,
        items: [] as { id: string; x: number; z: number }[],
      }
    }
    // 카드 적은 층은 한 고객사 프로젝트를 한 줄로 (최대 7개) — 여러 줄이면 판을 비스듬히 봐서 앞뒤 간격이 줄어
    // 앞줄 · 뒷줄 카드가 화면에서 겹침. 카드 많은 층은 판이 너무 길어지지 않게 지금처럼 격자
    const workSparse = (layerCounts.get('work') ?? 0) <= DENSE_LAYER_THRESHOLD
    const cols = workSparse
      ? Math.min(MAX_WORK_GROUP_COLS, sorted.length)
      : Math.min(MAX_WORK_GROUP_COLS, Math.max(1, Math.ceil(Math.sqrt(sorted.length * 2.2))))
    const rowCount = Math.ceil(sorted.length / cols)
    const base = Math.floor(sorted.length / rowCount)
    const extra = sorted.length % rowCount
    const rows: LayoutNode[][] = []
    let cursor = 0
    for (let row = 0; row < rowCount; row++) {
      const size = base + (row < extra ? 1 : 0)
      rows.push(sorted.slice(cursor, cursor + size))
      cursor += size
    }
    const rowWidths = rows.map(
      (row) =>
        row.reduce((sum, node) => sum + slotWidth(node), 0) + Math.max(row.length - 1, 0) * GAP_X,
    )
    const blockWidth = Math.max(180, ...rowWidths)
    const blockDepth = Math.max(WORK_GAP_Z, (rowCount - 1) * WORK_GAP_Z + WORK_GAP_Z * 0.5)
    const items: { id: string; x: number; z: number }[] = []
    rows.forEach((row, r) => {
      const rowWidth = rowWidths[r]!
      let xCursor = -rowWidth / 2
      const z = (r - (rowCount - 1) / 2) * WORK_GAP_Z
      for (const node of row) {
        const w = slotWidth(node)
        items.push({ id: node.id, x: xCursor + w / 2, z })
        xCursor += w + GAP_X
      }
    })
    return { key, width: blockWidth, depth: blockDepth, items }
  })

  // 고객사 무리 블록을 와이드 화면 비율(가로 넓게)에 맞춰 채워 세로로 길게 쌓이지 않게 함
  const totalBlockArea = workBlocks.reduce(
    (sum, block) => sum + (block.width + CLIENT_GROUP_GAP_X) * (block.depth + CLIENT_GROUP_GAP_Z),
    0,
  )
  const maxBlockWidth = workBlocks.reduce((max, block) => Math.max(max, block.width), 0)
  const twoSideBySide =
    workBlocks.length >= 2 ? workBlocks[0]!.width + CLIENT_GROUP_GAP_X + workBlocks[1]!.width : 0
  const targetWidth = Math.max(
    maxBlockWidth,
    Math.min(twoSideBySide, 2200),
    Math.sqrt(totalBlockArea * 3.6),
  )
  const blockRows: { items: typeof workBlocks; width: number; depth: number }[] = []
  for (const block of workBlocks) {
    // 들어갈 여유가 있는 기존 줄을 먼저 채워 좌우 빈 공간을 최소화
    const fitRow = blockRows.find(
      (row) => row.width + CLIENT_GROUP_GAP_X + block.width <= targetWidth,
    )
    if (fitRow) {
      fitRow.items.push(block)
      fitRow.width += CLIENT_GROUP_GAP_X + block.width
      fitRow.depth = Math.max(fitRow.depth, block.depth)
    } else {
      blockRows.push({ items: [block], width: block.width, depth: block.depth })
    }
  }
  const totalBlockDepth =
    blockRows.reduce((sum, row) => sum + row.depth, 0) +
    Math.max(blockRows.length - 1, 0) * CLIENT_GROUP_GAP_Z
  const anchors = new Map<string, { x: number; z: number }>()
  let zCursor = -totalBlockDepth / 2
  for (const row of blockRows) {
    let xCursor = -row.width / 2
    const rowCenterZ = zCursor + row.depth / 2
    for (const block of row.items) {
      const anchor = { x: xCursor + block.width / 2, z: rowCenterZ }
      anchors.set(block.key, anchor)
      for (const item of block.items) {
        positions.set(item.id, { x: anchor.x + item.x, y: LAYER_Y.work, z: anchor.z + item.z })
      }
      xCursor += block.width + CLIENT_GROUP_GAP_X
    }
    zCursor += row.depth + CLIENT_GROUP_GAP_Z
  }

  // 2) 고객사 — 제 사업 · 프로젝트 무리 격자의 정가운데 위 (도메인 · 고객사 층)
  for (const node of nodes) {
    if (node.kind !== 'client') continue
    const anchor = anchors.get(node.id) ?? { x: 0, z: 0 }
    positions.set(node.id, { x: anchor.x, y: LAYER_Y.org, z: anchor.z })
  }

  // 한 자리에 놓을 노드들을 그 자리를 가운데로 줄 맞춘 격자로 (가로로 넓게, 마지막 줄도 가운데)
  const widthById = new Map(nodes.map((node) => [node.id, slotWidth(node)]))
  const placeGrid = (ids: string[], center: Point3) => {
    const cols = Math.min(CROWD_MAX_COLS, Math.ceil(Math.sqrt(ids.length * CROWD_ASPECT)))
    const rowCount = Math.ceil(ids.length / cols)
    const cellX = Math.max(...ids.map((id) => widthById.get(id) ?? 0)) * CROWD_ROOM.x + GAP_X
    ids.forEach((id, k) => {
      const row = Math.floor(k / cols)
      const inRow = row === rowCount - 1 ? ids.length - row * cols : cols
      const col = k % cols
      positions.set(id, {
        x: center.x + (col - (inRow - 1) / 2) * cellX,
        y: center.y,
        z: center.z + (row - (rowCount - 1) / 2) * GAP_Z * CROWD_ROOM.z,
      })
    })
  }

  // 4) 인재 · 기술 — 이어진 위층 노드들 가운데. 이어진 게 없는 노드는 돌려줘서 따로 모음
  const placeUnder = (layer: 'people' | 'skill', from: LayerId[]) => {
    const loose: string[] = []
    for (const node of byLayer(layer)) {
      const linked = (neighbors.get(node.id) ?? [])
        .map((id) => positions.get(id))
        .filter((p): p is Point3 => p !== undefined && from.some((l) => p.y === LAYER_Y[l]))
      if (linked.length === 0) {
        loose.push(node.id)
        continue
      }
      const { x, z } = mean(linked)
      positions.set(node.id, { x, y: LAYER_Y[layer], z })
    }
    return loose
  }
  // 이어진 게 없는 노드 — 지금까지 놓인 것보다 앞쪽 가운데에 격자로 모음
  // (바깥 원에 두면 판 가장자리 곳곳에 흩어져 한쪽으로 쏠려 보임)
  const placeLoose = (layer: 'people' | 'skill', loose: string[]) => {
    if (loose.length === 0) return
    // 같은 층에 놓인 것 기준 (다른 층까지 보면 판만 앞뒤로 길어짐). 같은 층이 비었으면 가운데
    const sameLayer = [...positions.values()].filter((p) => p.y === LAYER_Y[layer])
    const rows = Math.ceil(
      loose.length / Math.min(CROWD_MAX_COLS, Math.ceil(Math.sqrt(loose.length * CROWD_ASPECT))),
    )
    const z =
      sameLayer.length > 0
        ? Math.max(...sameLayer.map((p) => p.z)) +
          GAP_Z * 2 +
          ((rows - 1) / 2) * GAP_Z * CROWD_ROOM.z
        : 0
    placeGrid(loose.sort(), { x: 0, y: LAYER_Y[layer], z })
  }
  const loosePeople = placeUnder('people', ['work', 'org'])

  // 4-0) 인재 층 칸 맞춤 — 사람마다 이어진 프로젝트 가운데가 다 달라 밀어내기만 하면 흩어져 보이니
  // 층 전체를 같은 칸으로 나누고, 각자 제 자리에서 가장 가까운 빈 칸에 넣음 (프로젝트 밑 근처에 있으면서 줄이 맞음)
  // 한 자리에 몰린 사람(한 프로젝트 참여자 · 펼친 참여자)은 그 자리 둘레 칸으로 퍼짐. 사람을 펼쳐 나온 동료는 그 사람 둘레에,
  // 아무 데도 안 이어진 인재는 맨 앞 줄 뒤 가운데에
  snapToCells(byLayer('people'), loosePeople, positions, widthById, LAYER_Y.people, neighbors)

  // 4-1) 도메인 — 같은 도메인 · 고객사 층에서 제 고객사 줄 왼쪽 옆에 나란히 ('통신  SK텔레콤')
  // 고객사 바로 뒤에 두면 평면에선 안 겹쳐도 2.5D는 판을 비스듬히 봐서 앞뒤가 줄고 카드가 커져 화면에서 겹침.
  // 같은 층 고객사가 없으면(프로젝트만 이어짐 등) 이어진 것들 뒤쪽에
  const domains = nodes.filter((node) => node.kind === 'domain')
  domains.forEach((domain, i) => {
    const relatedNodes = nodes.filter(
      (node) =>
        node.id !== domain.id &&
        ((neighbors.get(domain.id) ?? []).includes(node.id) ||
          ((node.kind === 'client' || node.kind === 'project') &&
            node.attrs.domain?.id === domain.id)),
    )
    const sameLayer = relatedNodes.flatMap((node) => {
      const p = positions.get(node.id)
      return p && p.y === LAYER_Y.org ? [{ id: node.id, p }] : []
    })
    if (sameLayer.length > 0) {
      const left = Math.min(...sameLayer.map(({ id, p }) => p.x - (widthById.get(id) ?? 0) / 2))
      const { z } = mean(sameLayer.map(({ p }) => p))
      // 고객사 왼쪽 끝과 같은 폭 기준 (자리 폭이 바뀌어도 둘이 같이 따라가게)
      const domainWidth = widthById.get(domain.id) ?? labelWidth(domain)
      positions.set(domain.id, {
        x: left - DOMAIN_GAP_X - domainWidth / 2,
        y: LAYER_Y.org,
        z,
      })
      return
    }
    const related = relatedNodes
      .map((node) => positions.get(node.id))
      .filter((p): p is Point3 => p !== undefined)
    if (related.length > 0) {
      const { x, z } = mean(related)
      positions.set(domain.id, { x, y: LAYER_Y.org, z: z - GAP_Z })
      return
    }
    const angle = (i / domains.length) * Math.PI * 2
    const r = domains.length > 1 ? 90 : 0
    positions.set(domain.id, { x: Math.cos(angle) * r, y: LAYER_Y.org, z: Math.sin(angle) * r })
  })

  // 5) 층마다 겹친 이름표를 밀어냄 (id 순으로 돌려 매번 같은 결과)
  // 사업 · 프로젝트 층은 위에서 이미 GAP_X · WORK_GAP_Z 무겹침 격자로 배치해 중복 검사를 생략함
  // 기술은 인재 층 배치(격자 · 밀어내기)가 끝난 뒤 실제 인재 좌표 아래에 놓음
  for (const { id } of LAYERS) {
    if (id === 'work') continue
    if (id === 'skill') placeLoose('skill', placeUnder('skill', ['people']))
    const list = byLayer(id).sort((a, b) => a.id.localeCompare(b.id))
    const points = list.map((node) => ({ ...positions.get(node.id)!, width: slotWidth(node) }))
    relax(points, GAP_Z)
    list.forEach((node, i) => {
      const { x, y, z } = points[i]!
      positions.set(node.id, { x, y, z })
    })
  }

  // 6) 이름표까지 감싼 상자의 가운데로 옮기고 판 크기를 잡음 (평균으로 옮기면 한쪽이 비어 판이 커짐)
  const entries = [...positions]
  const edgesX = entries.flatMap(([id, p]) => [
    p.x - (widthById.get(id) ?? 0) / 2,
    p.x + (widthById.get(id) ?? 0) / 2,
  ])
  const zs = entries.map(([, p]) => p.z)
  const cx = entries.length > 0 ? (Math.min(...edgesX) + Math.max(...edgesX)) / 2 : 0
  const cz = entries.length > 0 ? (Math.min(...zs) + Math.max(...zs)) / 2 : 0
  for (const [, p] of entries) {
    p.x -= cx
    p.z -= cz
  }
  // 판은 카드보다 적당히 넉넉하게 — 겹친 카드를 비켜 놓아도 판 안에 있어 보이되 과하게 멀어지지 않게
  const halfX = Math.max(
    360,
    ...entries.map(([id, p]) => Math.abs(p.x) + (widthById.get(id) ?? 0) / 2 + PLANE_PAD.x),
  )
  const halfZ = Math.max(240, ...entries.map(([, p]) => Math.abs(p.z) + PLANE_PAD.z))
  return { positions, halfX, halfZ }
}
