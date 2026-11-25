import type { CardKind } from '../constants'
import type { GraphEdge, GraphNode } from '../types'

/** 노드 표시 — 고름(sel) · 질의에 맞음(hit) · 흐리게(dim) · 보통 */
export type NodeLook = 'normal' | 'sel' | 'hit' | 'dim'
/** 선 표시 — 강조 경로(path) · 고른 노드의 선(near) · 흐리게(dim) · 보통 */
export type EdgeLook = 'normal' | 'path' | 'near' | 'dim'

/** 그래프에 그릴 노드 — 카드 종류 · 표시까지 정해 둔 것 */
export interface CanvasNode extends GraphNode {
  card: CardKind
  look: NodeLook
}

/** 그래프에 그릴 선 — 관계 이름 · 표시까지 정해 둔 것 */
export interface CanvasEdge extends GraphEdge {
  label: string
  look: EdgeLook
}

interface IdSets {
  nodes: Set<string>
  edges: Set<string>
}

/** 무엇을 강조할지 — 질의 중이면 답, 고른 노드가 있으면 그 노드, 아니면 검색 결과 경로 */
export interface Highlight {
  selected: string | null
  query: IdSets | null
  path: IdSets
}

export function nodeLook(id: string, { selected, query, path }: Highlight): NodeLook {
  if (id === selected) return 'sel'
  if (query) return query.nodes.has(id) ? 'hit' : 'dim'
  if (selected) return 'normal'
  return path.nodes.has(id) ? 'normal' : 'dim'
}

export function edgeLook(edge: GraphEdge, { selected, query, path }: Highlight): EdgeLook {
  if (query) return query.edges.has(edge.id) ? 'path' : 'dim'
  if (selected) return edge.source === selected || edge.target === selected ? 'near' : 'normal'
  return path.edges.has(edge.id) ? 'path' : 'dim'
}
