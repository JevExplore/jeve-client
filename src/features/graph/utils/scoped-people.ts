import type { GraphEdge, GraphNode } from '../types'

/**
 * 그래프에서 비인물 허브(프로젝트·사업·고객사·도메인·기술)를 선택했을 때
 * 오른쪽 결과 인물 패널에 표시할 관련 사람 id를 관계 종류별로 수집함.
 * (입사 전 참여자 등 사람 노드를 중간 허브로 넣지 않아 WORKED_WITH 상대가 섞이지 않음)
 */
export function collectScopedPersonIds(
  selected: GraphNode,
  nodes: readonly GraphNode[],
  edges: readonly GraphEdge[],
): Set<string> {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const hubIds = new Set([selected.id])
  const addChildren = (type: GraphEdge['type']) => {
    for (const edge of edges) {
      if (edge.type !== type || !hubIds.has(edge.target)) continue
      const child = byId.get(edge.source)
      if (child && child.kind !== 'person') hubIds.add(child.id)
    }
  }

  if (selected.kind === 'domain') addChildren('IN_DOMAIN')
  if (selected.kind === 'domain' || selected.kind === 'client') addChildren('FOR_CLIENT')
  if (selected.kind === 'domain' || selected.kind === 'client' || selected.kind === 'program') {
    addChildren('IN_PROGRAM')
  }

  const personIds = new Set<string>()
  for (const edge of edges) {
    if (hubIds.has(edge.source) && byId.get(edge.target)?.kind === 'person') {
      personIds.add(edge.target)
    } else if (hubIds.has(edge.target) && byId.get(edge.source)?.kind === 'person') {
      personIds.add(edge.source)
    }
  }
  return personIds
}
