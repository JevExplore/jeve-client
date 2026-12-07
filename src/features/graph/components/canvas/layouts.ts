import cytoscape, { type Core, type Layouts, type NodeCollection } from 'cytoscape'
import fcose from 'cytoscape-fcose'
import type { ELK } from 'elkjs/lib/elk.bundled.js'

import { CARD_SIZE, COLUMN, COLUMN_LABEL } from '../../constants'
import type { NodeKind } from '../../types'

cytoscape.use(fcose)

export interface Point {
  x: number
  y: number
}

const kindOf = (cy: Core, id: string) => cy.getElementById(id).data('kind') as NodeKind

/**
 * 자유 배치 (fcose) — 한꺼번에 많이 늘면 처음부터, 조금 늘면 지금 자리에서 이어서 배치
 * fixed를 주면 그 노드는 그 자리에 두고 나머지(새로 펼친 이웃)만 다듬음
 * 카드가 커서(최대 216 × 52) 서로 밀어내는 힘 · 선 길이를 점보다 넉넉하게 둠
 */
export function fcoseLayout(
  cy: Core,
  addedCount: number,
  animate: boolean,
  fixed?: NodeCollection,
  preservePositions = false,
): Layouts {
  return cy.layout({
    name: 'fcose',
    quality: 'proof',
    animate,
    animationDuration: 500,
    // 고정할 노드가 있거나 클러스터 펼침 직후면 지금 자리에서 이어서 (전체가 뒤섞이지 않게)
    randomize: !fixed && !preservePositions && addedCount > 4,
    fixedNodeConstraint: fixed?.map((node) => ({ nodeId: node.id(), position: node.position() })),
    nodeRepulsion: () => 85000,
    // 프로젝트 반폭(100) + 사람 반폭(88) + 역할 라벨 여유(70)를 고려해 기본 선 길이를 넉넉하게 둠
    // 공통 기술(HAS_SKILL) 선은 사람들을 프로젝트에서 멀리 끌고 가지 않게 더 길고 약하게 당김
    idealEdgeLength: (edge: cytoscape.EdgeSingular) =>
      edge.data('type') === 'HAS_SKILL' ? 340 : 250,
    edgeElasticity: (edge: cytoscape.EdgeSingular) =>
      edge.data('type') === 'HAS_SKILL' ? 0.06 : 0.38,
    nodeSeparation: 110,
    gravity: 0.18,
    nodeDimensionsIncludeLabels: true,
    fit: false,
  } as cytoscape.LayoutOptions)
}

/** 정렬 버튼의 원 순서 — 0이 가운데 (고객사 · 사업 → 프로젝트 → 사람 → 기술) */
const RING: Record<NodeKind, number> = {
  client: 0,
  domain: 0,
  program: 0,
  project: 1,
  person: 2,
  skill: 3,
}
/** 원 하나에 놓을 때 카드 사이 둘레 길이 (카드 폭 + 틈) */
const RING_SLOT: Record<NodeKind, number> = {
  client: 0,
  domain: 0,
  program: 0,
  project: 220,
  person: 190,
  skill: 150,
}
/** 원과 원 사이 최소 간격 (역할 라벨이 들어갈 틈 확보) */
const RING_GAP = 155

/**
 * 정렬 (동심원) — 가운데에 고객사 · 사업, 바깥으로 프로젝트 · 사람 · 기술 원
 * 원 크기는 그 원에 놓을 카드 수에 맞추고, 바깥 원 노드는 안쪽에서 이어진 노드 쪽 각도에 놓아 선이 덜 엇갈리게
 * @returns 노드 가운데 좌표
 */
export function radialPositions(cy: Core): Map<string, Point> {
  const rings: string[][] = [[], [], [], []]
  cy.nodes().forEach((node) => {
    rings[RING[kindOf(cy, node.id())]]!.push(node.id())
  })
  const positions = new Map<string, Point>()
  const angles = new Map<string, number>()

  // 가운데 — 사업 · 고객사를 가로로 나란히
  const center = rings[0]!
  center.forEach((id, i) => {
    positions.set(id, { x: (i - (center.length - 1) / 2) * 260, y: 0 })
    angles.set(id, i === 0 ? -Math.PI / 2 : Math.PI / 2)
  })

  let radius = center.length > 0 ? 120 : 0
  for (let level = 1; level < rings.length; level++) {
    const ids = rings[level]!
    if (ids.length === 0) continue
    const kind = kindOf(cy, ids[0]!)
    radius = Math.max(radius + RING_GAP, (ids.length * RING_SLOT[kind]) / (2 * Math.PI))
    // 이미 놓은 이웃의 평균 각도 순으로 (없으면 원래 순서)
    const order = ids
      .map((id, index) => {
        const placed = cy
          .getElementById(id)
          .neighborhood('node')
          .map((n) => angles.get(n.id()))
          .filter((a): a is number => a !== undefined)
        const mean =
          placed.length > 0
            ? Math.atan2(
                placed.reduce((sum, a) => sum + Math.sin(a), 0),
                placed.reduce((sum, a) => sum + Math.cos(a), 0),
              )
            : index
        return { id, mean }
      })
      .sort((a, b) => a.mean - b.mean)
    order.forEach(({ id }, i) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / order.length
      angles.set(id, angle)
      positions.set(id, { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius })
    })
  }
  return positions
}

/** 지금 노드 자리 (가운데 좌표) */
export function currentPositions(cy: Core): Map<string, Point> {
  return new Map(cy.nodes().map((node) => [node.id(), { ...node.position() }]))
}

/** 카드 사이 최소 틈 (열 배치 ELK의 같은 열 카드 간격도 이 값 — 다르면 열 카드를 겹친 걸로 보고 밀어냄) */
const CARD_GAP = 16
/** 자유 배치에서 관계 라벨이 있는 선으로 연결된 두 카드 사이 최소 틈 (축소 상태에서도 역할 글자가 가려지지 않게) */
export const LABEL_EDGE_GAP = 108

/** 열 이름이 들어갈 자리 (카드 위) */
export const COLUMN_HEAD_SPACE = 30

/** 벌리는 동안 이보다 덜 겹친 건 다 벌어진 걸로 봄 px (소수점 계산 오차만) */
const POSITION_EPSILON = 1e-6

/**
 * 다 못 벌렸을 때 이만큼 덜 겹친 건 그대로 둠 px — 반씩 밀다 보면 0으로 딱 떨어지지 않는데,
 * 그 조금 남은 걸로 같은 열 카드를 오른쪽 빈자리로 밀어내지 않게
 */
const OVERLAP_SLACK = 0.5

/**
 * 겹친 카드를 덜 겹친 쪽(가로 · 세로)으로 겹치지 않을 만큼 벌린 자리
 * @param movable 주면 이 노드만 움직임 (나머지는 그 자리 고정). 없으면 모두
 * @param headRoom 열 배치 — 열 이름이 붙는 카드(종류마다 맨 위)와 그 위 다른 종류 카드 사이는 열 이름 자리만큼 띄움
 */
export function separated(
  cy: Core,
  positions: Map<string, Point>,
  movable?: Set<string>,
  headRoom = false,
): Map<string, Point> {
  const cards = [...positions].map(([id, p]) => {
    const kind = kindOf(cy, id)
    const [w, h] = CARD_SIZE[kind]
    return { id, kind, x: p.x, y: p.y, w, h, move: !movable || movable.has(id) }
  })
  type Card = (typeof cards)[number]
  // 종류마다 열 이름이 붙는 카드 (columnHeads와 같은 기준) — 카드가 움직이면 바뀌어서 매번 다시 잡음
  const heads = new Map<NodeKind, Card>()
  const refreshHeads = () => {
    if (!headRoom) return
    heads.clear()
    for (const card of cards) {
      const first = heads.get(card.kind)
      if (!first || card.y < first.y || (card.y === first.y && card.x < first.x)) {
        heads.set(card.kind, card)
      }
    }
  }
  // 라벨이 붙는 선으로 연결된 쌍을 한 번만 모아 두고, 반복문 안에서는 집합 조회만 함
  const labeledNeighbors = new Map<string, Set<string>>()
  cy.edges().forEach((edge) => {
    const type = edge.data('type') as string | undefined
    const label = String(edge.data('label') ?? '').trim()
    if (type === 'HAS_SKILL' || label.length === 0) return
    const source = edge.source().id()
    const target = edge.target().id()
    let fromSource = labeledNeighbors.get(source)
    if (!fromSource) labeledNeighbors.set(source, (fromSource = new Set()))
    fromSource.add(target)
    let fromTarget = labeledNeighbors.get(target)
    if (!fromTarget) labeledNeighbors.set(target, (fromTarget = new Set()))
    fromTarget.add(source)
  })
  const gapBetween = (a: Card, b: Card) =>
    labeledNeighbors.get(a.id)?.has(b.id) ? LABEL_EDGE_GAP : CARD_GAP
  const verticalClearance = (a: Card, b: Card) => {
    const lower = a.y <= b.y ? b : a
    const needsHead = a.kind !== b.kind && heads.get(lower.kind) === lower
    // 열 제목 자리와 역할 라벨 간격 중 큰 쪽 (열 배치에서도 라벨이 숨지 않게)
    const gap = Math.max(gapBetween(a, b), needsHead ? COLUMN_HEAD_SPACE : 0)
    return (a.h + b.h) / 2 + gap
  }
  let settledAll = false
  for (let round = 0; round < 50; round++) {
    refreshHeads()
    let moved = false
    for (let i = 0; i < cards.length; i++) {
      for (let j = i + 1; j < cards.length; j++) {
        const a = cards[i]!
        const b = cards[j]!
        if (!a.move && !b.move) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const overX = (a.w + b.w) / 2 + gapBetween(a, b) - Math.abs(dx)
        const overY = verticalClearance(a, b) - Math.abs(dy)
        if (overX <= POSITION_EPSILON || overY <= POSITION_EPSILON) continue
        // 덜 겹친 쪽으로 밀어냄. 둘 다 움직일 수 있으면 반씩
        const push =
          overX < overY
            ? { x: (dx < 0 ? -1 : 1) * overX, y: 0 }
            : { x: 0, y: (dy < 0 ? -1 : 1) * overY }
        const share = a.move && b.move ? 0.5 : 1
        if (a.move) {
          a.x -= push.x * share
          a.y -= push.y * share
        }
        if (b.move) {
          b.x += push.x * share
          b.y += push.y * share
        }
        moved = true
      }
    }
    if (!moved) {
      settledAll = true
      break
    }
  }
  // 고정 카드 사이에 끼어 위아래로 번갈아 밀리기만 했으면, 아직 겹치는 카드는 같은 줄 카드들 오른쪽 빈자리로
  if (!settledAll) {
    refreshHeads()
    for (const card of cards) {
      if (!card.move) continue
      const sameRow = cards.filter(
        (other) =>
          other !== card &&
          Math.abs(card.y - other.y) < verticalClearance(card, other) - OVERLAP_SLACK,
      )
      const clearance = (other: (typeof cards)[number]) =>
        (card.w + other.w) / 2 + gapBetween(card, other)
      if (sameRow.some((other) => Math.abs(card.x - other.x) < clearance(other) - OVERLAP_SLACK)) {
        card.x = sameRow.reduce((x, other) => Math.max(x, other.x + clearance(other)), card.x)
      }
    }
  }
  return new Map(cards.map((card) => [card.id, { x: card.x, y: card.y }]))
}

let elkInstance: Promise<ELK> | null = null
/** elkjs는 무거워서 (gzip 450KB) 처음 열 배치를 고를 때 한 번만 불러옴 */
const loadElk = () =>
  (elkInstance ??= import('elkjs/lib/elk.bundled.js').then(
    ({ default: ElkConstructor }) => new ElkConstructor(),
  ))

/**
 * 열 배치 (ELK layered) — 기술 · 사람 · 프로젝트 · 사업 · 고객사 열은 지키고,
 * 열 안의 순서 · 간격은 선이 덜 엇갈리게 계산. elkjs가 무거워서 열 배치를 고를 때만 불러옴
 * @returns 노드 가운데 좌표
 */
export async function elkPositions(cy: Core): Promise<Map<string, Point>> {
  const elk = await loadElk()
  // 계산하는 사이 필터로 빠진 노드는 cy에서 종류를 못 찾으니 넘길 때 기억해 둠
  const kinds = new Map<string, NodeKind>()
  const children = cy.nodes().map((n) => {
    const kind = kindOf(cy, n.id())
    kinds.set(n.id(), kind)
    const [width, height] = CARD_SIZE[kind]
    return {
      id: n.id(),
      width,
      height,
      layoutOptions: { 'elk.partitioning.partition': String(COLUMN[kind]) },
    }
  })
  // 사람 열을 프로젝트별로 모아 쌓을 때 쓸 이웃 (계산하는 사이 빠진 노드가 있어도 되게 미리 모음)
  const neighbors = new Map<string, string[]>()
  cy.edges().forEach((e) => {
    const [a, b] = [e.source().id(), e.target().id()]
    neighbors.set(a, [...(neighbors.get(a) ?? []), b])
    neighbors.set(b, [...(neighbors.get(b) ?? []), a])
  })
  // 선은 위 줄 → 아래 줄 방향으로 (줄 순서를 거스르지 않게)
  const edges = cy.edges().map((e) => {
    const [a, b] = [e.source().id(), e.target().id()]
    const [left, right] = COLUMN[kindOf(cy, a)] <= COLUMN[kindOf(cy, b)] ? [a, b] : [b, a]
    return { id: e.id(), sources: [left], targets: [right] }
  })
  const graph = await elk.layout({
    id: 'root',
    children,
    edges,
    layoutOptions: {
      'elk.algorithm': 'layered',
      // 화면이 가로로 넓어서 줄을 위 → 아래로 쌓고, 한 줄 안은 옆으로 늘어놓음
      'elk.direction': 'DOWN',
      'elk.partitioning.activate': 'true',
      // 따로 떨어진 무리(기술 하나 + 그 사람 묶음 등)를 따로 배치하면 줄 순서가 무리마다 달라져서 한 판에 놓음
      'elk.separateConnectedComponents': 'false',
      'elk.layered.spacing.nodeNodeBetweenLayers': '116',
      'elk.spacing.nodeNode': String(CARD_GAP),
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
    },
  })
  // ELK는 왼쪽 위, Cytoscape는 가운데 좌표라서 카드 크기의 절반만큼 옮김
  const positions = new Map(
    (graph.children ?? []).map((c) => [
      c.id,
      { x: (c.x ?? 0) + (c.width ?? 0) / 2, y: (c.y ?? 0) + (c.height ?? 0) / 2 },
    ]),
  )
  const kindOfId = (id: string) => kinds.get(id)!
  return packPeople(positions, kindOfId, (id) => neighbors.get(id) ?? [])
}

/** 사람 줄 한 줄에 이보다 많으면 줄을 늘림 (한 줄로 길게 늘이면 맞출 때 카드가 너무 작아짐) */
const PEOPLE_PER_ROW = 8
const MAX_PEOPLE_ROWS = 5
/** 프로젝트 무리 사이 틈 (무리 안은 CARD_GAP) */
const PEOPLE_GROUP_GAP = 40

/**
 * 사람 줄 정리 — ELK는 사람이 많으면 한 줄로 길게 늘이고, 몇 명은 아래위 층으로 따로 빼 놓음
 * 같은 프로젝트(위 줄에서 이어진 가장 가까운 노드) 사람끼리 모아 왼쪽부터 붙여 놓고,
 * 사람이 많으면 2~4줄로 접어 쌓음. 프로젝트는 제 무리 가운데 위로, 나머지 위아래 줄은 줄어든 폭에 맞춰 당김
 * @returns 노드 가운데 좌표
 */
export function packPeople(
  positions: Map<string, Point>,
  kindOfId: (id: string) => NodeKind,
  neighborsOf: (id: string) => string[],
): Map<string, Point> {
  const people = [...positions.keys()].filter((id) => kindOfId(id) === 'person')
  if (people.length === 0) return positions
  const [w, h] = CARD_SIZE.person
  const rows = Math.min(MAX_PEOPLE_ROWS, Math.ceil(people.length / PEOPLE_PER_ROW))
  const ys = people.map((id) => positions.get(id)!.y)
  const top = Math.min(...ys)
  const bottom = Math.max(...ys)

  // 이어진 위 줄 노드 중 가장 가까운 줄 · 가장 왼쪽 — 없으면 위쪽 연결 없는 인물끼리 한 무리로
  const anchorOf = (id: string) =>
    neighborsOf(id)
      .filter((other) => positions.has(other) && COLUMN[kindOfId(other)] < COLUMN.person)
      .sort(
        (a, b) =>
          COLUMN[kindOfId(b)] - COLUMN[kindOfId(a)] || positions.get(a)!.x - positions.get(b)!.x,
      )[0]
  const unanchored = Symbol()
  const groups = new Map<string | symbol, { anchor?: string; x: number; ids: string[] }>()
  for (const id of people) {
    const anchor = anchorOf(id)
    const key = anchor ?? unanchored
    const x = positions.get(anchor ?? id)!.x
    const group = groups.get(key)
    if (group) group.ids.push(id)
    else groups.set(key, { anchor, x, ids: [id] })
  }

  // 무리를 왼쪽부터 촘촘히 놓음 (ELK가 길게 벌려 둔 자리는 버림)
  const result = new Map(positions)
  const ordered = [...groups.values()].sort((a, b) => a.x - b.x)
  let cursor = Math.min(...people.map((id) => positions.get(id)!.x)) - w / 2
  /** 무리를 붙인 노드 → 옮긴 가로 자리 (무리 가운데) */
  const anchorX = new Map<string, number>()
  for (const { anchor, ids } of ordered) {
    ids.sort((a, b) => positions.get(a)!.x - positions.get(b)!.x)
    const cols = Math.ceil(ids.length / rows)
    const width = cols * w + (cols - 1) * CARD_GAP
    ids.forEach((id, i) => {
      result.set(id, {
        x: cursor + (i % cols) * (w + CARD_GAP) + w / 2,
        y: top + Math.floor(i / cols) * (h + CARD_GAP),
      })
    })
    if (anchor) anchorX.set(anchor, cursor + width / 2)
    cursor += width + PEOPLE_GROUP_GAP
  }

  // 다른 줄 — 무리를 붙인 노드는 무리 가운데로, 나머지는 바뀐 폭에 맞춰 비례로 옮김
  // 사람 줄이 두꺼워지거나 얇아진 만큼 아래 줄(기술)을 옮김. 겹치면 그리기 전에 separated가 벌림
  const before = [...anchorX.keys()].map((id) => positions.get(id)!.x)
  const after = [...anchorX.values()]
  const scale =
    before.length > 1 && Math.max(...before) > Math.min(...before)
      ? (Math.max(...after) - Math.min(...after)) / (Math.max(...before) - Math.min(...before))
      : 1
  const from = before.length > 0 ? Math.min(...before) : 0
  const to = after.length > 0 ? Math.min(...after) : 0
  const used = Math.max(...[...groups.values()].map(({ ids }) => Math.min(rows, ids.length)))
  const shift = top + (used - 1) * (h + CARD_GAP) - bottom
  // 아래 줄(기술)은 이어진 사람들 가운데 아래로 (비례로 옮기면 한쪽 끝으로 밀려남)
  const belowX = (id: string) => {
    const xs = neighborsOf(id)
      .filter((other) => result.has(other) && kindOfId(other) === 'person')
      .map((other) => result.get(other)!.x)
    return xs.length > 0 ? xs.reduce((sum, x) => sum + x, 0) / xs.length : undefined
  }
  for (const [id, p] of positions) {
    if (kindOfId(id) === 'person') continue
    const below = COLUMN[kindOfId(id)] > COLUMN.person ? belowX(id) : undefined
    result.set(id, {
      x: below ?? anchorX.get(id) ?? to + (p.x - from) * scale,
      y: p.y > bottom ? p.y + shift : p.y,
    })
  }
  return result
}

export function presetLayout(cy: Core, positions: Map<string, Point>, animate: boolean): Layouts {
  return cy.layout({
    name: 'preset',
    positions: (node: cytoscape.NodeSingular) => positions.get(node.id()) ?? node.position(),
    animate,
    animationDuration: 450,
    fit: false,
  } as cytoscape.LayoutOptions)
}

/** 열 배치에서 열마다 맨 위에 붙이는 이름 (그래프 좌표) */
export interface ColumnHead {
  label: string
  x: number
  y: number
}

/**
 * 종류마다 맨 위 카드(같은 높이면 왼쪽) 모서리 위에 그 열의 종류 이름을 둠
 * — 가로 · 세로 최솟값을 따로 잡으면 카드를 끌어 옮겼을 때 다른 카드 위에 이름이 놓여서, 한 카드에 붙임
 */
export function columnHeads(cy: Core, positions: Map<string, Point>): ColumnHead[] {
  const corners = new Map<NodeKind, Point>()
  for (const [id, p] of positions) {
    const kind = kindOf(cy, id)
    const [w, h] = CARD_SIZE[kind]
    const prev = corners.get(kind)
    const corner = { x: p.x - w / 2, y: p.y - h / 2 }
    if (!prev || corner.y < prev.y || (corner.y === prev.y && corner.x < prev.x)) {
      corners.set(kind, corner)
    }
  }
  return [...corners]
    .sort(([a], [b]) => COLUMN[a] - COLUMN[b])
    .map(([kind, corner]) => ({
      label: COLUMN_LABEL[kind],
      x: corner.x,
      y: corner.y - COLUMN_HEAD_SPACE + 6,
    }))
}
