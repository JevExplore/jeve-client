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
): Layouts {
  return cy.layout({
    name: 'fcose',
    quality: 'proof',
    animate,
    animationDuration: 500,
    // 고정할 노드가 있으면 지금 자리에서 이어서 (처음부터 섞으면 고정이 무의미)
    randomize: !fixed && addedCount > 4,
    fixedNodeConstraint: fixed?.map((node) => ({ nodeId: node.id(), position: node.position() })),
    nodeRepulsion: () => 45000,
    idealEdgeLength: () => 140,
    edgeElasticity: () => 0.3,
    nodeSeparation: 80,
    gravity: 0.25,
    nodeDimensionsIncludeLabels: true,
    fit: false,
  } as cytoscape.LayoutOptions)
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
  const children = cy.nodes().map((n) => {
    const kind = kindOf(cy, n.id())
    const [width, height] = CARD_SIZE[kind]
    return {
      id: n.id(),
      width,
      height,
      layoutOptions: { 'elk.partitioning.partition': String(COLUMN[kind]) },
    }
  })
  // 선은 왼쪽 열 → 오른쪽 열 방향으로 (열 순서를 거스르지 않게)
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
      'elk.direction': 'RIGHT',
      'elk.partitioning.activate': 'true',
      'elk.layered.spacing.nodeNodeBetweenLayers': '64',
      'elk.spacing.nodeNode': '14',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
    },
  })
  // ELK는 왼쪽 위, Cytoscape는 가운데 좌표라서 카드 크기의 절반만큼 옮김
  return new Map(
    (graph.children ?? []).map((c) => [
      c.id,
      { x: (c.x ?? 0) + (c.width ?? 0) / 2, y: (c.y ?? 0) + (c.height ?? 0) / 2 },
    ]),
  )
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

/** 열 이름이 들어갈 자리 (카드 위) */
export const COLUMN_HEAD_SPACE = 30

/** 열마다 가장 왼쪽 위 카드 모서리 위에 그 열의 종류 이름을 둠 */
export function columnHeads(cy: Core, positions: Map<string, Point>): ColumnHead[] {
  const corners = new Map<NodeKind, Point>()
  for (const [id, p] of positions) {
    const kind = kindOf(cy, id)
    const [w, h] = CARD_SIZE[kind]
    const prev = corners.get(kind)
    const corner = { x: p.x - w / 2, y: p.y - h / 2 }
    corners.set(
      kind,
      prev ? { x: Math.min(prev.x, corner.x), y: Math.min(prev.y, corner.y) } : corner,
    )
  }
  return [...corners]
    .sort(([a], [b]) => COLUMN[a] - COLUMN[b])
    .map(([kind, corner]) => ({
      label: COLUMN_LABEL[kind],
      x: corner.x,
      y: corner.y - COLUMN_HEAD_SPACE + 6,
    }))
}
