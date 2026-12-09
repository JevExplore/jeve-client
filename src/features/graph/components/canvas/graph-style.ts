import type { Core, EdgeSingular, NodeSingular, StylesheetJson } from 'cytoscape'

import { cardSizeOf } from '../../constants'
import type { CanvasEdge } from '../../utils/looks'
import type { NodeKind } from '../../types'
import { EDGE_LABEL, labelSizeAt } from './edge-labels'

/** 질의 경로 점선 [선, 빈칸] px */
const DASH = [6, 6] as const

/** 선 굵기 · 진하기 (graph-lab "Cytoscape + 카드" 값) */
const EDGE = {
  normal: 1.4,
  /** 고른 노드에 이어진 선 — 빨간 근거 점선과 같은 굵기의 진한 회색 점선 */
  near: 1.6,
  path: 1.6,
  dimOpacity: 0.14,
  /** 근거 점선은 빨강을 옅게 (진하면 선이 많을 때 정신없음) */
  pathOpacity: 0.5,
}

/** 노드 모양 — 카드 테두리와 비슷하게 두어야 선이 카드 가장자리에서 끝남 */
const SHAPE: Record<NodeKind, 'round-rectangle' | 'rectangle' | 'hexagon'> = {
  person: 'round-rectangle',
  project: 'rectangle',
  program: 'round-rectangle',
  client: 'round-rectangle',
  domain: 'round-rectangle',
  skill: 'hexagon',
}

/** 선 이름 글꼴 — Cytoscape는 따옴표가 든 글꼴 목록을 못 읽어서 따옴표를 뺌 */
export const readLabelFont = (el: HTMLElement) =>
  getComputedStyle(el).getPropertyValue('--font-sans').trim().replaceAll(/['"]/g, '')

/** 밑 캔버스(base-edges)에 그릴 보통 · 흐린 선 모양 — Cytoscape 선과 같은 값 */
export const readBaseEdgeLook = (el: HTMLElement) => ({
  color: getComputedStyle(el).getPropertyValue('--border-color-default').trim(),
  width: EDGE.normal,
  dimOpacity: EDGE.dimOpacity,
})

/** CSS 토큰 값을 읽음 (Cytoscape는 캔버스에 그려서 CSS 변수를 직접 못 씀) */
function readTokens(el: HTMLElement) {
  const css = getComputedStyle(el)
  const read = (name: string) => css.getPropertyValue(name).trim()
  return {
    // 보통 선은 옅은 기본 테두리, 고른 노드의 선은 진한 회색 점선
    line: read('--border-color-default'),
    near: read('--color-gray-600'),
    path: read('--color-graph-person'),
    surface: read('--background-color-surface'),
    font: readLabelFont(el),
  }
}

export function buildGraphStyle(el: HTMLElement): StylesheetJson {
  const color = readTokens(el)
  const kindOf = (node: NodeSingular) => node.data('kind') as NodeKind
  /** 카드 배율 (강조 카드만 1보다 큼) */
  const scaleOf = (node: NodeSingular) => (node.data('scale') as number | undefined) ?? 1
  // 가운데가 아니라 선 시작에서 labelAt만큼 떨어진 자리에 (edge-labels가 카드 · 다른 이름을 피해 정함)
  const edgeLabel = (textColor: string, weight: number) => ({
    'source-label': 'data(label)',
    'source-text-offset': (edge: EdgeSingular) => edge.data('labelAt') ?? 0,
    'source-text-rotation': 'autorotate' as const,
    'font-family': color.font,
    'font-size': (edge: EdgeSingular) => labelSizeAt(edge.cy().zoom()),
    'font-weight': weight,
    color: textColor,
    'text-background-color': color.surface,
    'text-background-opacity': 1,
    'text-background-padding': `${EDGE_LABEL.pad}px`,
  })

  return [
    {
      // 노드는 자리 · 누르기만 맡고, 보이는 모양은 위에 겹친 카드가 그림
      selector: 'node',
      style: {
        shape: (node: NodeSingular) => SHAPE[kindOf(node)],
        // 강조 카드를 키우면(GraphController focusScale) 누르는 자리 · 선 끝도 같이 커짐
        width: (node: NodeSingular) =>
          cardSizeOf(kindOf(node), node.data('name') as string | undefined)[0] * scaleOf(node),
        height: (node: NodeSingular) =>
          cardSizeOf(kindOf(node), node.data('name') as string | undefined)[1] * scaleOf(node),
        'z-index': (node: NodeSingular) => (scaleOf(node) > 1 ? 10 : 0),
        'background-opacity': 0,
        'border-width': 0,
        label: '',
        'overlay-opacity': 0,
      },
    },
    {
      selector: 'edge',
      style: {
        width: EDGE.normal,
        'line-color': color.line,
        'curve-style': 'bezier',
        'overlay-opacity': 0,
        // 보통 · 흐린 선은 카드 층 밑 캔버스(base-edges)가 그림 — 이 캔버스는 활성 선만 (흐린 카드 위 · 활성 카드 밑)
        opacity: 0,
      },
    },
    {
      selector: 'edge.near',
      style: {
        'line-color': color.near,
        width: EDGE.near,
        opacity: 1,
        'line-style': 'dashed',
        'line-dash-pattern': [...DASH],
      },
    },
    {
      selector: 'edge.path',
      style: {
        'line-color': color.path,
        opacity: 1,
        'line-opacity': EDGE.pathOpacity,
        width: EDGE.path,
        'line-style': 'dashed',
        'line-dash-pattern': [...DASH],
      },
    },
    // 관계 이름은 마우스를 올리거나 고른 노드의 선에만 (경로 선까지 다 쓰면 이름끼리 겹쳐 읽히지 않음)
    { selector: 'edge.near.labeled', style: edgeLabel(color.near, 400) },
    { selector: 'edge.path.labeled', style: edgeLabel(color.path, 600) },
    // 어디에 놓아도 카드나 다른 이름과 겹치는 이름은 숨김
    { selector: 'edge.crowded', style: { 'source-label': '' } },
  ]
}

/** 이보다 이름 붙일 선이 많으면 관계 이름을 숨김 (겹치는 개별 이름은 edge-labels의 crowded가 따로 정리) */
const MAX_LABELED_EDGES = 30

/**
 * 선마다 표시 클래스 (경로 · 고른 노드의 선 · 흐리게 · 이름)
 * 바뀐 선만 클래스를 갱신해 호버마다 전체 캔버스 스타일 재계산을 막고, 라벨 대상이 바뀌었는지 반환
 */
export function applyEdgeLooks(cy: Core, edges: CanvasEdge[]): boolean {
  const byId = new Map(edges.map((e) => [e.id, e]))
  const isNear = (look: CanvasEdge['look']) => look === 'near' || look === 'near-path'
  const labeledCount = edges.filter((e) => isNear(e.look) && e.label.trim().length > 0).length
  const labeled = labeledCount <= MAX_LABELED_EDGES
  let labeledChanged = false
  cy.edges().forEach((edge) => {
    const info = byId.get(edge.id())
    const look = info?.look ?? 'normal'
    const hasLabel = (info?.label.trim().length ?? 0) > 0
    const wantNear = look === 'near'
    const wantPath = look === 'path' || look === 'near-path'
    const wantDim = look === 'dim'
    const wantLabeled = isNear(look) && hasLabel && labeled

    if (edge.hasClass('near') !== wantNear) {
      if (wantNear) edge.addClass('near')
      else edge.removeClass('near')
    }
    if (edge.hasClass('path') !== wantPath) {
      if (wantPath) edge.addClass('path')
      else edge.removeClass('path')
    }
    if (edge.hasClass('dim') !== wantDim) {
      if (wantDim) edge.addClass('dim')
      else edge.removeClass('dim')
    }
    if (edge.hasClass('labeled') !== wantLabeled) {
      labeledChanged = true
      if (wantLabeled) edge.addClass('labeled')
      else edge.removeClass('labeled crowded')
    }
  })
  return labeledChanged
}
