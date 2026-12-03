import {
  edgeRoles,
  type FilterFacet,
  type GraphEdge,
  type GraphFilter,
  type GraphNode,
} from '../types'

export const FILTER_FACETS: FilterFacet[] = ['role', 'skill', 'project', 'business', 'client']

/** 필터 칩 하나 — 값(역할 이름 또는 노드 id)과 보이는 이름 */
export interface FacetOption {
  value: string
  label: string
}

export type FacetOptions = Record<FilterFacet, FacetOption[]>

/** 아무것도 끄지 않은 필터 */
export const emptyGraphFilter = (): GraphFilter => ({
  off: { role: [], skill: [], project: [], business: [], client: [] },
})

/**
 * 꺼 둔 값 중 지금 패널에 칩이 있는 것의 수 (필터 버튼의 숫자)
 * 처음으로 등으로 칩이 사라진 값은 끈 상태는 기억하되 (다시 펼치면 꺼진 채로) 개수에서는 뺌
 */
export const countOff = (filter: GraphFilter, facets: FacetOptions) =>
  FILTER_FACETS.reduce((sum, facet) => {
    const off = new Set(filter.off[facet])
    return sum + facets[facet].filter((option) => off.has(option.value)).length
  }, 0)

/** 여러 개 고르는 값이 같은지 (고른 순서는 안 봄) */
const sameSelection = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value))

/** 두 필터가 같은지. 고칠 때마다 새 객체가 생겨서 값으로 비교함 (껐다 켠 필터도 같게) */
export const sameGraphFilter = (a: GraphFilter, b: GraphFilter) =>
  FILTER_FACETS.every((facet) => sameSelection(a.off[facet], b.off[facet]))

/** 많이 나온 값이 앞, 같으면 이름 순 */
function ranked(counts: Map<string, { label: string; count: number }>): FacetOption[] {
  return [...counts]
    .sort(([, a], [, b]) => b.count - a.count || a.label.localeCompare(b.label, 'ko'))
    .map(([value, { label }]) => ({ value, label }))
}

/**
 * 지금 그래프에 보이는 노드 · 선에서 필터 칩을 만듦 (펼치면 하나씩 늘어남)
 * 역할은 참여 선의 역할, 기술 · 프로젝트 · 사업 · 고객사는 그 노드. 이어진 선이 많은 순
 */
export function facetOptions(nodes: GraphNode[], edges: GraphEdge[]): FacetOptions {
  const degree = new Map<string, number>()
  const roles = new Map<string, { label: string; count: number }>()
  for (const edge of edges) {
    degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1)
    degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1)
    for (const role of edgeRoles(edge)) {
      roles.set(role, { label: role, count: (roles.get(role)?.count ?? 0) + 1 })
    }
  }
  const byKind = (kind: GraphNode['kind']) =>
    ranked(
      new Map(
        nodes
          .filter((node) => node.kind === kind)
          .map((node) => [node.id, { label: node.name, count: degree.get(node.id) ?? 0 }]),
      ),
    )

  return {
    role: ranked(roles),
    skill: byKind('skill'),
    project: byKind('project'),
    business: byKind('program'),
    client: byKind('client'),
  }
}

/** 필터를 적용한 결과 — 뺄 노드 · 선, 결과 인물과 끊겨서 흐리게 둘 노드 */
export interface AppliedFilter {
  hiddenNodes: Set<string>
  hiddenEdges: Set<string>
  dimmed: Set<string>
}

/**
 * 끈 값에 걸리는 노드 · 선을 빼고, 그래서 결과 인물과 이어지지 않게 된 노드는 흐리게 남김
 * - 기술 · 프로젝트 · 사업 · 고객사를 끄면 그 노드. 고객사(FOR_CLIENT)나 사업(IN_PROGRAM)을 끄면 연결된 프로젝트도 함께 숨김
 * - 역할을 끄면 그 역할로 참여한 선 (역할이 여럿이면 다 꺼야. 사람 · 프로젝트는 다른 선으로 이어져 있으면 그대로)
 * - 그래서 선이 하나도 안 남은 노드는 뺌. 결과 인물만 흐리게 남김
 * @param roots 결과 인물 id — 여기서 이어지는지 봄
 */
export function applyGraphFilter(
  nodes: GraphNode[],
  edges: GraphEdge[],
  filter: GraphFilter,
  roots: Set<string>,
): AppliedFilter {
  const { off } = filter
  const hiddenNodes = new Set([...off.skill, ...off.project, ...off.business, ...off.client])
  for (const edge of edges) {
    if (
      (edge.type === 'FOR_CLIENT' || edge.type === 'IN_PROGRAM') &&
      hiddenNodes.has(edge.target)
    ) {
      hiddenNodes.add(edge.source)
    }
  }

  const offRoles = new Set(off.role)
  // 역할이 여럿인 참여 선은 그 역할을 다 껐을 때만 뺌 (PM · PL 중 PM만 꺼도 PL로 남음)
  const rolesAllOff = (edge: GraphEdge) => {
    const roles = edgeRoles(edge)
    return roles.length > 0 && roles.every((role) => offRoles.has(role))
  }
  const hiddenEdges = new Set(
    edges
      .filter(
        (edge) => hiddenNodes.has(edge.source) || hiddenNodes.has(edge.target) || rolesAllOff(edge),
      )
      .map((edge) => edge.id),
  )

  const shown = nodes.map((node) => node.id).filter((id) => !hiddenNodes.has(id))
  // 남은 선으로 결과 인물에서 닿는 노드. 필터 전에도 안 닿던 노드(후속 질문 답 등)는 흐리지 않음 — 필터가 끊은 것만 흐리게
  const { neighbors, reached } = reachable(shown, edges, hiddenEdges, roots)
  const reachedBefore =
    hiddenEdges.size > 0
      ? reachable(
          nodes.map((node) => node.id),
          edges,
          new Set(),
          roots,
        ).reached
      : reached

  // 필터 때문에 선이 하나도 안 남은 노드 — 결과 인물은 흐리게 남기고 (결과 인물 목록과 인원이 맞게), 나머지는 뺌
  const hadEdge = new Set(edges.flatMap((edge) => [edge.source, edge.target]))
  const dimmed = new Set<string>()
  for (const id of shown) {
    const isolated = hadEdge.has(id) && !neighbors.has(id)
    if (isolated && !roots.has(id)) hiddenNodes.add(id)
    else if (isolated || (reachedBefore.has(id) && !reached.has(id))) dimmed.add(id)
  }

  return { hiddenNodes, hiddenEdges, dimmed }
}

/**
 * 그래프에서 다시 묻기의 결과 인물 범위 — 필터로 숨겼거나(hidden) 필터가 선을 다 끊어 흐려진(dimmed) 사람은
 * '이 중' 범위(visible)에서 빼고 excluded로 보냄 (scope=all 답에도 다시 나오지 않게, 명세 5절)
 */
export function splitQueryPeople(
  ids: readonly string[],
  hidden: ReadonlySet<string>,
  dimmed: ReadonlySet<string>,
) {
  const filteredOut = (id: string) => hidden.has(id) || dimmed.has(id)
  return {
    visible: ids.filter((id) => !filteredOut(id)),
    excluded: ids.filter(filteredOut),
  }
}

/** 숨기지 않은 선을 따라 결과 인물(roots)에서 닿는 노드, 그리고 노드마다 이웃 */
function reachable(nodeIds: string[], edges: GraphEdge[], skip: Set<string>, roots: Set<string>) {
  const neighbors = new Map<string, string[]>()
  const link = (from: string, to: string) => {
    const list = neighbors.get(from)
    if (list) list.push(to)
    else neighbors.set(from, [to])
  }
  for (const edge of edges) {
    if (skip.has(edge.id)) continue
    link(edge.source, edge.target)
    link(edge.target, edge.source)
  }
  const reached = new Set(nodeIds.filter((id) => roots.has(id)))
  const stack = [...reached]
  while (stack.length > 0) {
    for (const next of neighbors.get(stack.pop()!) ?? []) {
      if (reached.has(next)) continue
      reached.add(next)
      stack.push(next)
    }
  }
  return { neighbors, reached }
}
