import type { Core, EdgeSingular, NodeSingular, StylesheetJson } from 'cytoscape'

import { CARD_SIZE } from '../../constants'
import type { CanvasEdge } from '../../utils/looks'
import type { NodeKind } from '../../types'
import { EDGE_LABEL, labelSizeAt } from './edge-labels'

/** 질의 경로 점선 [선, 빈칸] px */
export const DASH = [6, 6] as const

/** 선 굵기 · 진하기 (graph-lab "Cytoscape + 카드" 값) */
const EDGE = {
  normal: 1.4,
  near: 2.2,
  path: 2,
  dimOpacity: 0.14,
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

/** CSS 토큰 값을 읽음 (Cytoscape는 캔버스에 그려서 CSS 변수를 직접 못 씀) */
function readTokens(el: HTMLElement) {
  const css = getComputedStyle(el)
  const read = (name: string) => css.getPropertyValue(name).trim()
  return {
    line: read('--border-color-strong'),
    near: read('--text-color-secondary'),
    path: read('--color-graph-person'),
    surface: read('--background-color-surface'),
    font: readLabelFont(el),
  }
}

export function buildGraphStyle(el: HTMLElement): StylesheetJson {
  const color = readTokens(el)
  const kindOf = (node: NodeSingular) => node.data('kind') as NodeKind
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
        width: (node: NodeSingular) => CARD_SIZE[kindOf(node)][0],
        height: (node: NodeSingular) => CARD_SIZE[kindOf(node)][1],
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
        'transition-property': 'opacity, line-color, width',
        'transition-duration': 200,
      },
    },
    { selector: 'edge.dim', style: { opacity: EDGE.dimOpacity } },
    { selector: 'edge.near', style: { 'line-color': color.near, width: EDGE.near } },
    {
      selector: 'edge.path',
      style: {
        'line-color': color.path,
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
 * 열 배치도 선을 꺾지 않고 곧게 — 직각으로 꺾으면 세로 구간을 여러 선이 같이 써서 어디로 가는지 안 보임
 */
export function applyEdgeLooks(cy: Core, edges: CanvasEdge[]) {
  const byId = new Map(edges.map((e) => [e.id, e]))
  const isNear = (look: CanvasEdge['look']) => look === 'near' || look === 'near-path'
  const labeledCount = edges.filter((e) => isNear(e.look) && e.label.trim().length > 0).length
  const labeled = labeledCount <= MAX_LABELED_EDGES
  cy.edges().forEach((edge) => {
    const info = byId.get(edge.id())
    const look = info?.look ?? 'normal'
    const hasLabel = (info?.label.trim().length ?? 0) > 0
    // 고른 노드의 근거 선은 빨간 점선(path)으로 그리고 이름을 붙임
    edge.removeClass('near path dim labeled crowded').addClass(look === 'near-path' ? 'path' : look)
    if (isNear(look) && hasLabel && labeled) edge.addClass('labeled')
  })
}

/**
 * 질의 경로 점선이 흐르게 (초당 20px — React Flow animated 선처럼)
 * 움직임 줄이기 설정이면 멈춘 점선. 돌려받은 함수로 멈춤
 */
export function startDashAnimation(cy: Core): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  const period = DASH[0] + DASH[1]
  let frame = 0
  const tick = (now: number) => {
    if (cy.destroyed()) return
    const path = cy.edges('.path')
    if (path.nonempty()) path.style('line-dash-offset', -((now / 50) % period))
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}
