import type { CardKind } from '../constants'
import type { GraphEdge, GraphNode } from '../types'
import type { PersonClusterMeta } from './collapse-people'
import type { IdSets } from './collapse-phases'

/** 노드 표시 — 고름(sel) · 질의에 맞음(hit) · 올리거나 고른 노드와 이어진 인물(near) · 흐리게(dim) · 보통 */
export type NodeLook = 'normal' | 'sel' | 'hit' | 'near' | 'dim'
/** 선 표시 — 강조 경로(path) · 고른 노드의 선(near, 경로면 near-path) · 흐리게(dim) · 보통 */
type EdgeLook = 'normal' | 'path' | 'near' | 'near-path' | 'dim'

/** 그래프에 그릴 노드 — 카드 종류 · 표시까지 정해 둔 것 */
export type CanvasNode = GraphNode & {
  card: CardKind
  look: NodeLook
  /** 사람 묶음 카드 메타 정보 */
  cluster?: PersonClusterMeta
}

/** 그래프에 그릴 선 — 관계 이름 · 표시까지 정해 둔 것 */
export type CanvasEdge = GraphEdge & {
  label: string
  look: EdgeLook
}

/**
 * 무엇을 강조할지 — 질의 중이면 답, 마우스를 올리거나 고른 노드가 있으면 그 노드와 바로 이어진 것,
 * 아무것도 없으면 선은 다 옅은 회색 (결과만 보기여도 같음), 노드는 흐리지 않음
 */
export interface Highlight {
  selected: string | null
  /** 마우스를 올린 노드, 없으면 고른 노드 */
  focus: string | null
  /** focus와 바로 이어진 노드 (focus 포함). focus가 없으면 null */
  near: Set<string> | null
  query: IdSets | null
  /** 비교에 담은 사람 — 고른 카드와 같은 테두리 */
  compared: ReadonlySet<string>
  path: IdSets
  /** 결과만 보기 — 검색 결과에 이어진 것만 남김 (선 색은 평소와 같음) */
  showPath: boolean
}

export function nodeLook(
  node: Pick<GraphNode, 'id' | 'kind'>,
  { selected, focus, near, query, compared }: Highlight,
): NodeLook {
  const { id } = node
  if (id === selected || compared.has(id)) return 'sel'
  // 마우스를 올리거나 고른 노드가 있으면 그 노드와 이어진 것만 또렷 (후속 질문 중에도)
  if (near && !near.has(id)) return 'dim'
  if (query?.nodes.has(id)) return 'hit'
  // 프로젝트에 올리면 참여한 인물이 어디 있는지 보이게 (인물은 많아서 또렷하기만 해서는 안 띔)
  if (near && id !== focus && node.kind === 'person') return 'near'
  return near || !query ? 'normal' : 'dim'
}

/**
 * 축소 화면에서 크게 보일 카드 — 고른 · 결과 · 이어진 카드
 * hasFocus: 고르거나 마우스를 올린 노드가 있음 — 그러면 흐리지 않은 카드 전부, 없으면 질의 답 · 고른 카드만
 * (흐린 카드가 있는지로 짐작하면 필터만 걸어도 커지고, 다 이어진 그래프에서는 올려도 안 커짐)
 */
export function emphasizedIds(nodes: Pick<CanvasNode, 'id' | 'look'>[], hasFocus: boolean) {
  return new Set(
    nodes.filter((n) => n.look !== 'dim' && (hasFocus || n.look !== 'normal')).map((n) => n.id),
  )
}

export function edgeLook(edge: GraphEdge, { focus, query, path }: Highlight): EdgeLook {
  // 근거 선 — 후속 질문 중이면 그 답, 아니면 검색 결과
  const isEvidence = (query ?? path).edges.has(edge.id)
  if (focus) {
    if (edge.source !== focus && edge.target !== focus) return 'dim'
    // 근거 선이면 빨간 점선 그대로, 아니면 진한 회색 — 둘 다 관계 이름
    return isEvidence ? 'near-path' : 'near'
  }
  // 처음엔 선을 다 옅은 회색으로 (점선까지 진하게 그리면 선이 많을 때 지저분함). 후속 질문 중일 때만 근거 선을 빨간 점선
  return query && isEvidence ? 'path' : 'dim'
}
