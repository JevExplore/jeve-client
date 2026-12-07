import { edgeRoles, type GraphEdge, type GraphNode } from '../types'

/**
 * 그래프에서 비인물 허브(프로젝트·사업·고객사·도메인·기술)를 선택했을 때
 * 오른쪽 인물 패널에 표시할 관련 사람 id와 그 범위 연결선에서 맡은 역할을 함께 수집함.
 * (입사 전 참여자 등 사람 노드를 중간 허브로 넣지 않아 WORKED_WITH 상대가 섞이지 않음)
 */
export function collectScopedPeople(
  selected: GraphNode,
  nodes: readonly GraphNode[],
  edges: readonly GraphEdge[],
): Map<string, Set<string>> {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const hubIds = new Set([selected.id])
  // 프로젝트가 직접 걸린 고객사 (한 사업 안 단계가 서로 다른 고객사일 수 있음)
  const clientOf = new Map(
    edges.filter((edge) => edge.type === 'FOR_CLIENT').map((edge) => [edge.source, edge.target]),
  )
  const addChildren = (type: GraphEdge['type']) => {
    for (const edge of edges) {
      if (edge.type !== type || !hubIds.has(edge.target)) continue
      const child = byId.get(edge.source)
      if (!child || child.kind === 'person') continue
      // 고객사 · 도메인에서 사업을 거쳐 단계로 갈 때, 다른 고객사에 걸린 단계는 빼고 고객사를 모르는 단계만 따라감
      if (type === 'IN_PROGRAM' && selected.kind !== 'program' && child.kind === 'project') {
        const clientId = child.attrs.client?.id ?? clientOf.get(child.id)
        if (clientId && !hubIds.has(clientId)) continue
      }
      hubIds.add(child.id)
    }
  }

  if (selected.kind === 'domain') addChildren('IN_DOMAIN')
  if (selected.kind === 'domain' || selected.kind === 'client') addChildren('FOR_CLIENT')
  if (selected.kind === 'domain' || selected.kind === 'client' || selected.kind === 'program') {
    addChildren('IN_PROGRAM')
  }

  const rolesByPerson = new Map<string, Set<string>>()
  for (const edge of edges) {
    const [hubId, personId] = hubIds.has(edge.source)
      ? [edge.source, edge.target]
      : [edge.target, edge.source]
    if (!hubIds.has(hubId) || byId.get(personId)?.kind !== 'person') continue
    const roles = rolesByPerson.get(personId) ?? new Set<string>()
    for (const role of edgeRoles(edge)) roles.add(role)
    rolesByPerson.set(personId, roles)
  }
  return rolesByPerson
}

/** 선택한 비인물 허브에 속한 관련 사람 id 집합 */
export function collectScopedPersonIds(
  selected: GraphNode,
  nodes: readonly GraphNode[],
  edges: readonly GraphEdge[],
): Set<string> {
  return new Set(collectScopedPeople(selected, nodes, edges).keys())
}
