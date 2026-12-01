import type { GraphLayout } from '@/common/stores/layout-store'
import type { Core, EdgeSingular, NodeSingular, StylesheetJson } from 'cytoscape'

import { CARD_SIZE } from '../../constants'
import type { CanvasEdge } from '../../utils/looks'
import type { NodeKind } from '../../types'

/** 질의 경로 점선 [선, 빈칸] px */
export const DASH = [6, 6] as const

/** 선 굵기 · 진하기 (graph-lab "Cytoscape + 카드" 값) */
const EDGE = {
  normal: 1.4,
  near: 2.2,
  path: 2,
  dimOpacity: 0.14,
  label: 11,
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

/** CSS 토큰 값을 읽음 (Cytoscape는 캔버스에 그려서 CSS 변수를 직접 못 씀) */
function readTokens(el: HTMLElement) {
  const css = getComputedStyle(el)
  const read = (name: string) => css.getPropertyValue(name).trim()
  return {
    line: read('--border-color-strong'),
    near: read('--text-color-secondary'),
    path: read('--color-graph-person'),
    surface: read('--background-color-surface'),
    // Cytoscape는 따옴표가 든 글꼴 목록을 못 읽어서 따옴표를 뺌
    font: read('--font-sans').replaceAll(/['"]/g, ''),
  }
}

/** 화면을 줄여도 선 이름이 작아지지 않게 (확대 1 아래에서는 글자를 그만큼 키움) */
const labelSize = (px: number) => (edge: EdgeSingular) => px / Math.min(edge.cy().zoom(), 1)

export function buildGraphStyle(el: HTMLElement): StylesheetJson {
  const color = readTokens(el)
  const kindOf = (node: NodeSingular) => node.data('kind') as NodeKind
  const edgeLabel = (textColor: string, weight: number) => ({
    label: 'data(label)',
    'font-family': color.font,
    'font-size': labelSize(EDGE.label),
    'font-weight': weight,
    color: textColor,
    'text-rotation': 'autorotate' as const,
    'text-background-color': color.surface,
    'text-background-opacity': 1,
    'text-background-padding': '2px',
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
    // 관계 이름은 고른 노드의 선이나 짧은 질의 경로에만 (선이 많으면 이름이 겹쳐 읽히지 않음)
    { selector: 'edge.near.labeled', style: edgeLabel(color.near, 400) },
    { selector: 'edge.path.labeled', style: edgeLabel(color.path, 600) },
    {
      // 열 배치에서는 선을 직각으로 꺾어 왼쪽 → 오른쪽 흐름이 보이게 (이름은 눕히지 않음)
      selector: 'edge.taxi',
      style: {
        'curve-style': 'taxi',
        'taxi-direction': 'horizontal',
        'taxi-turn': '50%',
        'text-rotation': 'none',
      },
    },
  ]
}

/** 이보다 선이 많으면 관계 이름을 숨김 (이름끼리 겹쳐 읽히지 않음) */
const MAX_LABELED_EDGES = 12

/** 선마다 표시 클래스 (경로 · 고른 노드의 선 · 흐리게 · 이름 · 열 배치의 꺾은 선) */
export function applyEdgeLooks(cy: Core, edges: CanvasEdge[], mode: GraphLayout) {
  const looks = new Map(edges.map((e) => [e.id, e.look]))
  const count = (look: CanvasEdge['look']) => edges.filter((e) => e.look === look).length
  const labeled = {
    near: count('near') <= MAX_LABELED_EDGES,
    path: count('path') <= MAX_LABELED_EDGES,
  }
  cy.edges().forEach((edge) => {
    const look = looks.get(edge.id()) ?? 'normal'
    edge.removeClass('near path dim labeled taxi').addClass(look)
    if ((look === 'near' && labeled.near) || (look === 'path' && labeled.path)) {
      edge.addClass('labeled')
    }
    if (mode === 'elk') edge.addClass('taxi')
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
