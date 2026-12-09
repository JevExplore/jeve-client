import cytoscape, { type Core, type Layouts, type NodeCollection } from 'cytoscape'
import fcose from 'cytoscape-fcose'
import type { ELK } from 'elkjs/lib/elk.bundled.js'

import {
  CARD_SIZE,
  cardSizeOf,
  COLUMN,
  COLUMN_LABEL,
  FOCUS_SCALE_MAX,
  WORKED_WITH_LABEL,
} from '../../constants'
import type { NodeKind } from '../../types'

cytoscape.use(fcose)

export interface Point {
  x: number
  y: number
}

const kindOf = (cy: Core, id: string) => cy.getElementById(id).data('kind') as NodeKind
/** 노드 실제 크기 (기술 카드는 이름 길이에 맞춰 가로가 넓어짐) */
const sizeOf = (cy: Core, id: string): [number, number] => {
  const node = cy.getElementById(id)
  return cardSizeOf(node.data('kind') as NodeKind, node.data('name') as string | undefined)
}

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
  compact = false,
): Layouts {
  return cy.layout({
    name: 'fcose',
    quality: 'proof',
    animate,
    animationDuration: 500,
    // 고정할 노드가 있거나 클러스터 펼침 직후면 지금 자리에서 이어서 (전체가 뒤섞이지 않게)
    // 정렬(compact)일 때는 흩어진 좌표를 버리고 처음부터 화면 안에 보기 좋게 다시 모음
    randomize: compact || (!fixed && !preservePositions && addedCount > 4),
    fixedNodeConstraint: fixed?.map((node) => ({ nodeId: node.id(), position: node.position() })),
    packComponents: true,
    tile: true,
    tilingPaddingHorizontal: compact ? 56 : 40,
    tilingPaddingVertical: compact ? 48 : 40,
    nodeRepulsion: () => (compact ? 68000 : 85000),
    // 프로젝트 반폭(100) + 사람 반폭(88) + 역할 라벨 여유(70)를 고려해 기본 선 길이를 넉넉하게 둠
    // 공통 기술(HAS_SKILL) 선은 사람들을 프로젝트에서 멀리 끌고 가지 않게 더 길고 약하게 당김
    idealEdgeLength: (edge: cytoscape.EdgeSingular) =>
      edge.data('type') === 'HAS_SKILL' ? (compact ? 280 : 340) : compact ? 220 : 250,
    edgeElasticity: (edge: cytoscape.EdgeSingular) =>
      edge.data('type') === 'HAS_SKILL' ? 0.06 : 0.38,
    nodeSeparation: compact ? 96 : 110,
    gravity: compact ? 0.36 : 0.18,
    gravityRange: compact ? 3.6 : 3.8,
    nodeDimensionsIncludeLabels: true,
    fit: false,
  } as cytoscape.LayoutOptions)
}

/** 자유 배치 정렬에서 서로 떨어진 연결 무리 사이 여백 px */
const COMPONENT_GAP = 84

/**
 * 자유 배치 정렬 — 동심원 대신 연결된 무리끼리 뭉친 형태를 유지하면서
 * 겹침을 풀고, 세로로 길쭉한 무리는 가로 화면에 맞춰 눕힌 뒤,
 * 여러 무리는 화면 가로세로 비율에 맞는 직사각형 줄로 중앙 정렬해 채움
 */
export function packFreeComponents(
  cy: Core,
  positions: Map<string, Point>,
  aspectRatio = 1.6,
): Map<string, Point> {
  if (positions.size === 0) return new Map()
  const ids = [...positions.keys()]
  const adjacency = new Map<string, string[]>(ids.map((id) => [id, []]))
  cy.edges().forEach((edge) => {
    const a = edge.source().id()
    const b = edge.target().id()
    if (!adjacency.has(a) || !adjacency.has(b)) return
    adjacency.get(a)!.push(b)
    adjacency.get(b)!.push(a)
  })

  // 연결 무리(컴포넌트) 분리
  const visited = new Set<string>()
  const groups: string[][] = []
  for (const start of ids) {
    if (visited.has(start)) continue
    const group: string[] = []
    const queue = [start]
    visited.add(start)
    while (queue.length > 0) {
      const id = queue.shift()!
      group.push(id)
      for (const next of adjacency.get(id) ?? []) {
        if (visited.has(next)) continue
        visited.add(next)
        queue.push(next)
      }
    }
    groups.push(group)
  }

  const boundsOf = (map: Map<string, Point>) => {
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const [id, p] of map) {
      const [w, h] = sizeOf(cy, id)
      minX = Math.min(minX, p.x - w / 2)
      maxX = Math.max(maxX, p.x + w / 2)
      minY = Math.min(minY, p.y - h / 2)
      maxY = Math.max(maxY, p.y + h / 2)
    }
    return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY }
  }

  // 각 무리 내부 겹침 해소 + 가로 화면에서 지나치게 세로로 긴 무리는 90도 눕혀 가로 활용
  const labeledNeighbors = collectLabeledNeighbors(cy, false)
  const packed = groups.map((group) => {
    const subset = new Map(group.map((id) => [id, positions.get(id)!]))
    let settled = separated(cy, subset, undefined, false, labeledNeighbors)
    let box = boundsOf(settled)
    if (aspectRatio >= 1 && group.length > 2 && box.height > box.width * 1.15) {
      const cx = (box.minX + box.maxX) / 2
      const cyMid = (box.minY + box.maxY) / 2
      const rotated = new Map(
        [...settled].map(([id, p]) => [id, { x: cx + (p.y - cyMid), y: cyMid + (p.x - cx) }]),
      )
      settled = separated(cy, rotated, undefined, false, labeledNeighbors)
      box = boundsOf(settled)
    }
    const local = new Map(
      [...settled].map(([id, p]) => [id, { x: p.x - box.minX, y: p.y - box.minY }]),
    )
    const key = [...group].sort()[0] ?? ''
    return {
      key,
      count: group.length,
      width: box.width,
      height: box.height,
      local,
    }
  })

  // 큰 무리부터 화면 비율에 맞는 직사각형 줄에 쌓고 각 줄을 가로 중앙 정렬
  packed.sort(
    (a, b) =>
      b.width * b.height - a.width * a.height || b.count - a.count || a.key.localeCompare(b.key),
  )

  const totalArea = packed.reduce(
    (sum, item) => sum + (item.width + COMPONENT_GAP) * (item.height + COMPONENT_GAP),
    0,
  )
  const maxItemWidth = Math.max(...packed.map((item) => item.width))
  const targetWidth = Math.max(maxItemWidth, Math.sqrt(totalArea * Math.max(aspectRatio, 1)))

  const rows: { items: typeof packed; width: number; height: number }[] = []
  for (const item of packed) {
    const last = rows.at(-1)
    if (last && last.width + COMPONENT_GAP + item.width <= targetWidth) {
      last.items.push(item)
      last.width += COMPONENT_GAP + item.width
      last.height = Math.max(last.height, item.height)
    } else {
      rows.push({ items: [item], width: item.width, height: item.height })
    }
  }

  const totalHeight =
    rows.reduce((sum, row) => sum + row.height, 0) + Math.max(rows.length - 1, 0) * COMPONENT_GAP
  const result = new Map<string, Point>()
  let cursorY = -totalHeight / 2
  for (const row of rows) {
    let cursorX = -row.width / 2
    for (const item of row.items) {
      const offsetY = cursorY + (row.height - item.height) / 2
      for (const [id, p] of item.local) {
        result.set(id, { x: cursorX + p.x, y: offsetY + p.y })
      }
      cursorX += item.width + COMPONENT_GAP
    }
    cursorY += row.height + COMPONENT_GAP
  }
  return result
}

/** 지금 노드 자리 (가운데 좌표) */
export function currentPositions(cy: Core): Map<string, Point> {
  return new Map(cy.nodes().map((node) => [node.id(), { ...node.position() }]))
}

/** 카드 사이 최소 틈 (열 배치 ELK의 같은 열 카드 간격도 이 값 — 다르면 열 카드를 겹친 걸로 보고 밀어냄) */
const CARD_GAP = 16
/** 자유 배치에서 관계 라벨이 있는 선으로 연결된 두 카드 사이 최소 틈 (축소 상태에서도 역할 글자가 가려지지 않게) */
export const LABEL_EDGE_GAP = 108
/** 줄 배치에서 '협업' 선이 있는 줄의 기본 카드 틈 ('협업' 두 글자 자리) */
export const ROW_LABEL_TEXT_GAP = 36
/**
 * 줄 배치에서 '협업' 두 글자 선으로 실제 이어진 옆 카드 사이 틈 (같은 줄 옆 사람끼리)
 * 축소 화면에서 두 사람이 다 강조돼 커져도(FOCUS_SCALE_MAX) '협업'이 가려지지 않게 커지는 폭만큼 더 둠
 */
export const ROW_LABEL_EDGE_GAP = ROW_LABEL_TEXT_GAP + CARD_SIZE.person[0] * (FOCUS_SCALE_MAX - 1)

/**
 * 선 이름이 가려지지 않게 두 카드 사이에 둘 틈. 이름 없는 선 · 기술 선은 undefined
 * 줄 배치의 '협업'만 짧아서 좁게 두고, '협업 · 3명' · 역할 이름처럼 긴 이름은 자유 배치와 같은 틈
 */
export function edgeLabelGap(type: unknown, label: unknown, rowLayout: boolean) {
  const text = String(label ?? '').trim()
  if (type === 'HAS_SKILL' || text.length === 0) return undefined
  return rowLayout && type === 'WORKED_WITH' && text === WORKED_WITH_LABEL
    ? ROW_LABEL_EDGE_GAP
    : LABEL_EDGE_GAP
}

/** 열 이름이 들어갈 자리 (카드 위) */
export const COLUMN_HEAD_SPACE = 30

/** 벌리는 동안 이보다 덜 겹친 건 다 벌어진 걸로 봄 px (소수점 계산 오차만) */
const POSITION_EPSILON = 1e-6

/**
 * 다 못 벌렸을 때 이만큼 덜 겹친 건 그대로 둠 px — 반씩 밀다 보면 0으로 딱 떨어지지 않는데,
 * 그 조금 남은 걸로 같은 열 카드를 오른쪽 빈자리로 밀어내지 않게
 */
const OVERLAP_SLACK = 0.5

/** 라벨이 붙는 선(HAS_SKILL 제외)으로 연결된 이웃 쌍과 그 사이 틈을 한 번에 수집 (여러 선이면 큰 쪽) */
function collectLabeledNeighbors(cy: Core, rowLayout: boolean): Map<string, Map<string, number>> {
  const labeledNeighbors = new Map<string, Map<string, number>>()
  const record = (from: string, to: string, gap: number) => {
    let gaps = labeledNeighbors.get(from)
    if (!gaps) labeledNeighbors.set(from, (gaps = new Map()))
    gaps.set(to, Math.max(gaps.get(to) ?? 0, gap))
  }
  cy.edges().forEach((edge) => {
    const gap = edgeLabelGap(edge.data('type'), edge.data('label'), rowLayout)
    if (gap === undefined) return
    const source = edge.source().id()
    const target = edge.target().id()
    record(source, target, gap)
    record(target, source, gap)
  })
  return labeledNeighbors
}

/**
 * 겹친 카드를 덜 겹친 쪽(가로 · 세로)으로 겹치지 않을 만큼 벌린 자리
 * @param movable 주면 이 노드만 움직임 (나머지는 그 자리 고정). 없으면 모두
 * @param headRoom 열 배치 — 열 이름이 붙는 카드(종류마다 맨 위)와 그 위 다른 종류 카드 사이는 열 이름 자리만큼 띄움
 * @param precomputedLabeled 미리 수집한 라벨 이웃 맵 (무리별 반복 호출 시 전체 간선 재순회 방지)
 */
export function separated(
  cy: Core,
  positions: Map<string, Point>,
  movable?: Set<string>,
  headRoom = false,
  precomputedLabeled?: Map<string, Map<string, number>>,
): Map<string, Point> {
  const cards = [...positions].map(([id, p]) => {
    const kind = kindOf(cy, id)
    const [w, h] = sizeOf(cy, id)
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
  const labeledNeighbors = precomputedLabeled ?? collectLabeledNeighbors(cy, headRoom)
  const gapBetween = (a: Card, b: Card) => labeledNeighbors.get(a.id)?.get(b.id) ?? CARD_GAP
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
  // 계산하는 사이 필터로 빠진 노드는 cy에서 종류 · 너비를 못 찾으니 넘길 때 기억해 둠
  const kinds = new Map<string, NodeKind>()
  const widths = new Map<string, number>()
  const children = cy.nodes().map((n) => {
    const kind = kindOf(cy, n.id())
    kinds.set(n.id(), kind)
    const [width, height] = sizeOf(cy, n.id())
    widths.set(n.id(), width)
    return {
      id: n.id(),
      width,
      height,
      layoutOptions: { 'elk.partitioning.partition': String(COLUMN[kind]) },
    }
  })
  // 사람 열을 위층 연결 순으로 모을 때 쓸 이웃 · 같은 종류끼리 라벨 선이 있는 층(예: 사람 간 협업)을 미리 수집
  const neighbors = new Map<string, string[]>()
  const labelGapByKind = new Map<NodeKind, number>()
  cy.edges().forEach((e) => {
    const [a, b] = [e.source().id(), e.target().id()]
    neighbors.set(a, [...(neighbors.get(a) ?? []), b])
    neighbors.set(b, [...(neighbors.get(b) ?? []), a])
    const kindA = kindOf(cy, a)
    const kindB = kindOf(cy, b)
    const gap = kindA === kindB ? edgeLabelGap(e.data('type'), e.data('label'), true) : undefined
    if (gap !== undefined) labelGapByKind.set(kindA, Math.max(labelGapByKind.get(kindA) ?? 0, gap))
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
  const pairGaps = collectLabeledNeighbors(cy, true)
  return packColumns(
    positions,
    kindOfId,
    (id) => neighbors.get(id) ?? [],
    labelGapByKind,
    (a, b) => pairGaps.get(a)?.get(b),
    (id) => widths.get(id) ?? CARD_SIZE[kindOfId(id)][0],
  )
}

/** 줄 배치 한 줄 최대 카드 수 — 7개 초과 시 2줄 이상으로 균형 있게 줄바꿈 */
export const MAX_ROW_ITEMS = 7
/** 서로 다른 종류 줄 사이 세로 간격 (열 제목과 역할 라벨 여유 확보) */
const BAND_GAP = 116
const BAND_ORDER: NodeKind[] = ['domain', 'client', 'program', 'project', 'person', 'skill']

/**
 * 줄 배치 정리 — 도메인 · 고객사 · 사업 · 프로젝트 · 사람 · 기술 모든 줄에 공통 적용
 * - 한 줄에 7개가 넘어가면 균형 있게 2줄 이상으로 접음 (예: 8개 → 4+4, 10개 → 5+5)
 * - 각 줄과 모든 층을 x=0 기준으로 중앙 정렬
 * - 위층 연결 평균 위치와 ELK 가로 순서를 왼쪽→오른쪽 열 순으로 유지해 선 꼬임을 줄임
 * - 같은 종류끼리 라벨 선(예: WORKED_WITH 협업)이 있는 층은 그 선 이름에 맞는 틈(edgeLabelGap)으로 벌려 후처리(separated)에서 줄이 깨지지 않게 함
 *   짧은 '협업'만 있는 줄은 기본 틈(ROW_LABEL_TEXT_GAP)으로 두고, 실제 협업선으로 이어진 옆 카드 사이만 커진 카드 몫까지 벌림
 * @param pairGapOf 두 카드 사이 선 이름 틈 (없으면 줄 전체를 같은 틈으로)
 * @returns 노드 가운데 좌표
 */
export function packColumns(
  positions: Map<string, Point>,
  kindOfId: (id: string) => NodeKind,
  neighborsOf: (id: string) => string[],
  labelGapByKind: ReadonlyMap<NodeKind, number> = new Map(),
  pairGapOf?: (a: string, b: string) => number | undefined,
  widthOfId?: (id: string) => number,
): Map<string, Point> {
  if (positions.size === 0) return new Map()
  const byKind = new Map<NodeKind, string[]>(BAND_ORDER.map((kind) => [kind, []]))
  for (const id of positions.keys()) {
    byKind.get(kindOfId(id))?.push(id)
  }

  const result = new Map<string, Point>()
  let cursorY = 0

  for (const kind of BAND_ORDER) {
    const ids = byKind.get(kind)!
    if (ids.length === 0) continue
    const [w, h] = CARD_SIZE[kind]
    const labelGap = labelGapByKind.get(kind)
    // 쌍별 틈을 알면 '협업'만 있는 줄은 기본 틈으로 두고 아래에서 이어진 쌍만 벌림 (협업선 하나로 줄 전체가 넓어지지 않게)
    const gap =
      labelGap === ROW_LABEL_EDGE_GAP && pairGapOf ? ROW_LABEL_TEXT_GAP : (labelGap ?? CARD_GAP)
    // 줄 사이(세로)는 위아래 카드가 협업선으로 이어질 수 있어 후처리(separated)가 요구하는 틈 그대로
    const rowGapY = labelGap ?? CARD_GAP

    // 위층에서 이어진 노드들의 평균 x로 1차 정렬하고, 동률이면 ELK 가로 순서로 정렬
    const sortKey = new Map<string, number>()
    for (const id of ids) {
      const upperXs = neighborsOf(id)
        .filter((other) => result.has(other) && COLUMN[kindOfId(other)] < COLUMN[kind])
        .map((other) => result.get(other)!.x)
      const key =
        upperXs.length > 0
          ? upperXs.reduce((sum, x) => sum + x, 0) / upperXs.length
          : positions.get(id)!.x
      sortKey.set(id, key)
    }
    ids.sort(
      (a, b) =>
        sortKey.get(a)! - sortKey.get(b)! ||
        positions.get(a)!.x - positions.get(b)!.x ||
        a.localeCompare(b),
    )

    const rowCount = Math.ceil(ids.length / MAX_ROW_ITEMS)
    const base = Math.floor(ids.length / rowCount)
    const extra = ids.length % rowCount
    const slots: { x: number; y: number; row: number }[] = []
    for (let row = 0; row < rowCount; row++) {
      const cols = base + (row < extra ? 1 : 0)
      const rowWidth = cols * w + (cols - 1) * gap
      const y = cursorY + h / 2 + row * (h + rowGapY)
      for (let col = 0; col < cols; col++) {
        slots.push({
          x: -rowWidth / 2 + col * (w + gap) + w / 2,
          y,
          row,
        })
      }
    }
    // 왼쪽 열부터 채워 위층과 같은 방향(좌→우)의 연결이 서로 엇갈리지 않게
    slots.sort((a, b) => a.x - b.x || a.row - b.row)
    const rows: { id: string; x: number; y: number }[][] = Array.from(
      { length: rowCount },
      () => [],
    )
    ids.forEach((id, index) => {
      const slot = slots[index]!
      rows[slot.row]!.push({ id, x: slot.x, y: slot.y })
    })
    for (const row of rows) {
      row.sort((a, b) => a.x - b.x)
      if (row.length > 0 && (pairGapOf || widthOfId)) {
        // 카드별 실제 너비(긴 기술명 등)와 옆 카드 선 이름 틈을 반영해 줄을 다시 가운데 정렬
        const rowWidths = row.map((cell) => widthOfId?.(cell.id) ?? w)
        const xs = [rowWidths[0]! / 2]
        for (let i = 1; i < row.length; i++) {
          const pairGap = pairGapOf?.(row[i - 1]!.id, row[i]!.id) ?? 0
          xs.push(xs[i - 1]! + (rowWidths[i - 1]! + rowWidths[i]!) / 2 + Math.max(gap, pairGap))
        }
        const center = (xs.at(-1)! + rowWidths.at(-1)! / 2) / 2
        row.forEach((cell, i) => (cell.x = xs[i]! - center))
      }
      for (const { id, x, y } of row) result.set(id, { x, y })
    }

    cursorY += rowCount * h + (rowCount - 1) * rowGapY + BAND_GAP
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
    const [w, h] = sizeOf(cy, id)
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
