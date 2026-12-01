import type { CardKind } from '../constants'
import type { GraphEdge, GraphNode } from '../types'
import type { IdSets } from './collapse-phases'

/** 노드 표시 — 고름(sel) · 질의에 맞음(hit) · 흐리게(dim) · 보통 */
export type NodeLook = 'normal' | 'sel' | 'hit' | 'dim'
/** 선 표시 — 강조 경로(path) · 옅은 경로(quiet) · 고른 노드의 선(near, 경로면 near-path) · 흐리게(dim) · 보통 */
export type EdgeLook = 'normal' | 'path' | 'quiet' | 'near' | 'near-path' | 'dim'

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

/**
 * 무엇을 강조할지 — 질의 중이면 답, 마우스를 올리거나 고른 노드가 있으면 그 노드와 바로 이어진 것,
 * 아무것도 없으면 선은 다 옅게 (검색 결과 경로는 옅은 점선), 노드는 흐리지 않음
 */
export interface Highlight {
  selected: string | null
  /** 마우스를 올린 노드, 없으면 고른 노드 */
  focus: string | null
  /** focus와 바로 이어진 노드 (focus 포함). focus가 없으면 null */
  near: Set<string> | null
  query: IdSets | null
  path: IdSets
}

export function nodeLook(id: string, { selected, near, query }: Highlight): NodeLook {
  if (id === selected) return 'sel'
  if (query) return query.nodes.has(id) ? 'hit' : 'dim'
  if (near && !near.has(id)) return 'dim'
  return 'normal'
}

export function edgeLook(edge: GraphEdge, { focus, query, path }: Highlight): EdgeLook {
  if (query) return query.edges.has(edge.id) ? 'path' : 'dim'
  if (focus) {
    if (edge.source !== focus && edge.target !== focus) return 'dim'
    // 검색 근거 선이면 빨간 점선 그대로
    return path.edges.has(edge.id) ? 'near-path' : 'near'
  }
  // 처음엔 선을 옅게 — 마우스를 올리거나 고르면 그 노드 선만 진하게
  return path.edges.has(edge.id) ? 'quiet' : 'dim'
}
