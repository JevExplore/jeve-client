import type { GraphEdge, GraphNode, NodeKind } from '../../../types'

/** 2.5D 층 — 위에서부터 도메인 / 고객사 / 사업 · 프로젝트 / 인재 / 기술 */
export type LayerId = 'domain' | 'client' | 'work' | 'people' | 'skill'

export const LAYERS: { id: LayerId; label: string; kinds: NodeKind[] }[] = [
  { id: 'domain', label: '도메인', kinds: ['domain'] },
  { id: 'client', label: '고객사', kinds: ['client'] },
  { id: 'work', label: '사업 · 프로젝트', kinds: ['program', 'project'] },
  { id: 'people', label: '인재', kinds: ['person'] },
  { id: 'skill', label: '기술', kinds: ['skill'] },
]

/** 층 높이 (월드 좌표 y) — 층 사이 간격을 넉넉히 둬 비스듬히 볼 때도 위아래 층 칩이 겹치지 않게 */
export const LAYER_Y: Record<LayerId, number> = {
  domain: 480,
  client: 240,
  work: 0,
  people: -240,
  skill: -480,
}

const LAYER_OF: Record<NodeKind, LayerId> = {
  domain: 'domain',
  client: 'client',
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
 * 비스듬히 내려다봐서 앞뒤 거리는 화면에서 반쯤으로 줄어듦 — 칩 높이의 3~4배를 띄워 겹치지 않게
 */
const GAP_Z = 108
const GAP_X = 44

/** 묶음 카드면 그 묶음 이름 (LayerNodeChip이 보여 주는 글자) */
type LayoutNode = GraphNode & { cluster?: { hubName: string } }

/** 이름표 너비 어림 (px ≈ 월드 좌표) — 한글 한 자 12, 표시 · 여백 44, 묶음 수 표시 30, 최대 224 */
export function labelWidth(node: LayoutNode) {
  const text = node.cluster?.hubName ?? node.name
  return Math.min(224, text.length * 12 + 44 + (node.cluster ? 30 : 0))
}

/** 고객사 무리 안에서 프로젝트 사이 간격 (해바라기 나선) */
const SPIRAL_STEP = 72
/** 판을 넓히는 몫 — 전체 맞춤은 이만큼 빼고 잡아서, 판만 커지고 카드 크기는 그대로 */
export const PLANE_GROW = { x: 60, z: 80 }
/** 판 가장자리와 맨 바깥 카드 사이 여백 (월드 좌표) */
const PLANE_PAD = { x: 80 + PLANE_GROW.x, z: 120 + PLANE_GROW.z }
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
/** 한 자리에 모인 인재를 펼치는 간격 · 가로로 더 넓히는 배율 (이름표가 옆으로 길어서) */
const CROWD_STEP = 120
const CROWD_STRETCH_X = 1.9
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

/** 같은 층 이름표가 겹치지 않게 밀어냄 (위치는 결정적 — 같은 입력이면 같은 자리) */
function relax(points: (Point3 & { width: number })[], gapZ: number, rounds = 120) {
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
  const neighbors = new Map<string, string[]>()
  for (const edge of edges) {
    neighbors.set(edge.source, [...(neighbors.get(edge.source) ?? []), edge.target])
    neighbors.set(edge.target, [...(neighbors.get(edge.target) ?? []), edge.source])
  }

  // 1) 고객사 무리 자리 — 큰 무리부터 원 위에 (무리가 하나면 가운데)
  const keyOf = clientKeys(nodes, edges)
  const groups = new Map<string, GraphNode[]>()
  for (const node of byLayer('work')) {
    const key = keyOf.get(node.id) ?? NO_CLIENT
    groups.set(key, [...(groups.get(key) ?? []), node])
  }
  for (const node of nodes)
    if (node.kind === 'client' && !groups.has(node.id)) groups.set(node.id, [])
  const ordered = [...groups.entries()].sort(
    ([ka, a], [kb, b]) => b.length - a.length || ka.localeCompare(kb),
  )
  const radiusOf = (count: number) => SPIRAL_STEP * Math.sqrt(Math.max(count, 1)) + 60
  const ring =
    ordered.length <= 1
      ? 0
      : Math.max(
          280,
          ordered.reduce((sum, [, list]) => sum + radiusOf(list.length) * 2 + 60, 0) /
            (2 * Math.PI),
        )
  const anchors = new Map<string, { x: number; z: number }>()
  ordered.forEach(([key], i) => {
    const angle = (i / ordered.length) * Math.PI * 2 - Math.PI / 2
    anchors.set(key, { x: Math.cos(angle) * ring * 1.35, z: Math.sin(angle) * ring * 0.85 })
  })

  // 2) 고객사 — 무리 자리
  for (const node of byLayer('client')) {
    const anchor = anchors.get(node.id) ?? { x: 0, z: 0 }
    positions.set(node.id, { x: anchor.x, y: LAYER_Y.client, z: anchor.z })
  }

  // 3) 사업 · 프로젝트 — 무리 자리에서 사업을 먼저, 나머지는 해바라기 나선
  for (const [key, list] of ordered) {
    const anchor = anchors.get(key)!
    const sorted = [...list].sort(
      (a, b) =>
        Number(b.kind === 'program') - Number(a.kind === 'program') || a.id.localeCompare(b.id),
    )
    sorted.forEach((node, k) => {
      const r = SPIRAL_STEP * Math.sqrt(k)
      const angle = k * GOLDEN_ANGLE
      positions.set(node.id, {
        x: anchor.x + Math.cos(angle) * r * 1.6,
        y: LAYER_Y.work,
        z: anchor.z + Math.sin(angle) * r * 0.8,
      })
    })
  }

  // 4) 인재 · 기술 — 이어진 위층 노드들 가운데. 이어진 게 없으면 바깥 원
  const placeUnder = (layer: 'people' | 'skill', from: LayerId[]) => {
    const list = byLayer(layer)
    list.forEach((node, i) => {
      const linked = (neighbors.get(node.id) ?? [])
        .map((id) => positions.get(id))
        .filter((p): p is Point3 => p !== undefined && from.some((l) => p.y === LAYER_Y[l]))
      if (linked.length > 0) {
        const { x, z } = mean(linked)
        positions.set(node.id, { x, y: LAYER_Y[layer], z })
        return
      }
      const angle = (i / Math.max(list.length, 1)) * Math.PI * 2
      positions.set(node.id, {
        x: Math.cos(angle) * (ring + 160),
        y: LAYER_Y[layer],
        z: Math.sin(angle) * (ring + 160) * 0.8,
      })
    })
  }
  placeUnder('people', ['work', 'client'])

  // 4-0) 같은 자리에 모인 인재 (한 프로젝트 참여자) — 한 점에서 밀어내면 옆으로 한 줄이 되니
  // 그 자리를 가운데로 해바라기처럼 둥글게 펼쳐 놓고 밀어냄 (이름표가 가로로 길어서 옆으로 더 넓게)
  const crowds = new Map<string, string[]>()
  for (const node of byLayer('people').sort((a, b) => a.id.localeCompare(b.id))) {
    const p = positions.get(node.id)!
    const key = `${Math.round(p.x)}:${Math.round(p.z)}`
    crowds.set(key, [...(crowds.get(key) ?? []), node.id])
  }
  for (const ids of crowds.values()) {
    if (ids.length < 2) continue
    const center = positions.get(ids[0]!)!
    ids.forEach((id, k) => {
      const r = CROWD_STEP * Math.sqrt(k + 0.5)
      const angle = k * GOLDEN_ANGLE
      positions.set(id, {
        x: center.x + Math.cos(angle) * r * CROWD_STRETCH_X,
        y: center.y,
        z: center.z + Math.sin(angle) * r,
      })
    })
  }

  // 4-1) 도메인 — 그 도메인의 고객사 · 프로젝트 가운데 위. 고른 적 없어 선이 없으면 속성의 도메인으로 찾음
  const domains = byLayer('domain')
  domains.forEach((domain, i) => {
    const below = nodes
      .filter(
        (node) =>
          (neighbors.get(domain.id) ?? []).includes(node.id) ||
          ((node.kind === 'client' || node.kind === 'project') &&
            node.attrs.domain?.id === domain.id),
      )
      .map((node) => positions.get(node.id))
      .filter((p): p is Point3 => p !== undefined && p.y !== LAYER_Y.domain)
    if (below.length > 0) {
      const { x, z } = mean(below)
      positions.set(domain.id, { x, y: LAYER_Y.domain, z })
      return
    }
    const angle = (i / domains.length) * Math.PI * 2
    const r = domains.length > 1 ? 90 : 0
    positions.set(domain.id, { x: Math.cos(angle) * r, y: LAYER_Y.domain, z: Math.sin(angle) * r })
  })

  // 5) 층마다 겹친 이름표를 밀어냄 (id 순으로 돌려 매번 같은 결과)
  // 기술은 인재 층 배치(해바라기 펼침 · 밀어내기)가 끝난 뒤 실제 인재 좌표 아래에 놓음
  for (const { id } of LAYERS) {
    if (id === 'skill') placeUnder('skill', ['people'])
    const list = byLayer(id).sort((a, b) => a.id.localeCompare(b.id))
    const points = list.map((node) => ({ ...positions.get(node.id)!, width: labelWidth(node) }))
    relax(points, GAP_Z)
    list.forEach((node, i) => {
      const { x, y, z } = points[i]!
      positions.set(node.id, { x, y, z })
    })
  }

  // 6) 이름표까지 감싼 상자의 가운데로 옮기고 판 크기를 잡음 (평균으로 옮기면 한쪽이 비어 판이 커짐)
  const widthOf = new Map(nodes.map((node) => [node.id, labelWidth(node)]))
  const entries = [...positions]
  const edgesX = entries.flatMap(([id, p]) => [
    p.x - (widthOf.get(id) ?? 0) / 2,
    p.x + (widthOf.get(id) ?? 0) / 2,
  ])
  const zs = entries.map(([, p]) => p.z)
  const cx = entries.length > 0 ? (Math.min(...edgesX) + Math.max(...edgesX)) / 2 : 0
  const cz = entries.length > 0 ? (Math.min(...zs) + Math.max(...zs)) / 2 : 0
  for (const [, p] of entries) {
    p.x -= cx
    p.z -= cz
  }
  // 판은 카드보다 넉넉하게 — 겹친 카드를 위아래로 비켜 놓아도 판 안에 있어 보이게
  const halfX = Math.max(
    460,
    ...entries.map(([id, p]) => Math.abs(p.x) + (widthOf.get(id) ?? 0) / 2 + PLANE_PAD.x),
  )
  const halfZ = Math.max(320, ...entries.map(([, p]) => Math.abs(p.z) + PLANE_PAD.z))
  return { positions, halfX, halfZ }
}
