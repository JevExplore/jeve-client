import { edgeRoles, type GraphEdge, type GraphNode } from '../types'

/** 노드 · 선 id 묶음 (강조할 것) */
export interface IdSets {
  nodes: Set<string>
  edges: Set<string>
}

/** 사업으로 묶은 그래프 — 화면에 그릴 노드 · 선과, 원래 id를 묶은 id로 바꾸는 표 */
export interface CollapsedGraph {
  nodes: GraphNode[]
  edges: GraphEdge[]
  /** 묶은 선의 관계 이름 (예: 참여 · 1·2·3차 · PM) */
  labels: Map<string, string>
  /** 원래 id를 화면에 그리는 id로 (묶인 프로젝트 → 사업, 묶인 선 → 묶은 선) */
  remap: (sets: IdSets) => IdSets
}

/** 사업 안 차수 (모르면 undefined) */
const phaseOf = (node: GraphNode) =>
  node.kind === 'project' && node.attrs.phase !== null ? String(node.attrs.phase) : undefined

/** 묶은 참여 선 이름 — 단계를 알면 '1·2·3차', 모르면 '프로젝트 N개', 역할이 있으면 뒤에 */
function bundleLabel(projects: GraphNode[], roles: string[]) {
  const phases = projects.map(phaseOf)
  const where = phases.every((phase) => phase !== undefined)
    ? `${[...new Set(phases)].sort((a, b) => Number(a) - Number(b)).join('·')}차`
    : `프로젝트 ${projects.length}개`
  return ['참여', where, ...(roles.length > 0 ? [roles.join(', ')] : [])].join(' · ')
}

/**
 * 같은 사업의 단계 프로젝트를 사업 하나로 묶어서 그림 — 사람 → 1·2·3차 선 여러 개 대신 사람 → 사업 선 하나
 * 사업 노드가 보이고 아직 펼치지 않았으면 묶음. 사업을 누르면(open) 단계 프로젝트가 다시 보임
 * @param evidence 근거 선 (질의 중이면 그 답, 아니면 검색 결과) — 근거와 아닌 선은 따로 묶음
 *   (묶음 하나가 다 빨간 점선이 되어 근거 밖 단계 · 역할까지 근거처럼 보이지 않게)
 */
export function collapsePhases(
  nodes: GraphNode[],
  edges: GraphEdge[],
  open: ReadonlySet<string>,
  evidence: ReadonlySet<string>,
  /** 필터로 끈 역할 — 묶은 선 이름에서 뺌 */
  offRoles: ReadonlySet<string> = new Set(),
): CollapsedGraph {
  const ids = new Set(nodes.map((node) => node.id))
  // 묶이는 프로젝트 → 그 사업
  const merged = new Map<string, string>()
  for (const edge of edges) {
    if (edge.type === 'IN_PROGRAM' && ids.has(edge.target) && !open.has(edge.target)) {
      merged.set(edge.source, edge.target)
    }
  }
  if (merged.size === 0) {
    return { nodes, edges, labels: new Map(), remap: (sets) => sets }
  }

  const byId = new Map(nodes.map((node) => [node.id, node]))
  // 원래 선 → 묶은 선 (단계 선은 사업 안으로 들어가서 null)
  const edgeOf = new Map<string, string | null>()
  const groups = new Map<string, { first: GraphEdge; members: GraphEdge[] }>()
  const kept: GraphEdge[] = []
  for (const edge of edges) {
    if (edge.type === 'IN_PROGRAM' && merged.has(edge.source)) {
      edgeOf.set(edge.id, null)
      continue
    }
    const source = merged.get(edge.source) ?? edge.source
    const target = merged.get(edge.target) ?? edge.target
    if (source === edge.source && target === edge.target) {
      kept.push(edge)
      continue
    }
    const id = `${source}~${edge.type}~${target}${evidence.has(edge.id) ? '~근거' : ''}`
    edgeOf.set(edge.id, id)
    const group = groups.get(id)
    if (group) group.members.push(edge)
    else groups.set(id, { first: { ...edge, id, source, target }, members: [edge] })
  }

  const labels = new Map<string, string>()
  for (const [id, { first, members }] of groups) {
    if (first.type !== 'PARTICIPATED_IN') continue
    const projects = members
      .map((edge) => byId.get(merged.has(edge.target) ? edge.target : edge.source))
      .filter((node): node is GraphNode => node !== undefined)
    const roles = [...new Set(members.flatMap(edgeRoles))].filter((role) => !offRoles.has(role))
    labels.set(id, bundleLabel(projects, roles))
  }

  return {
    nodes: nodes.filter((node) => !merged.has(node.id)),
    edges: [...kept, ...[...groups.values()].map(({ first }) => first)],
    labels,
    remap: ({ nodes: nodeIds, edges: edgeIds }) => ({
      nodes: new Set([...nodeIds].map((id) => merged.get(id) ?? id)),
      edges: new Set(
        [...edgeIds]
          .map((id) => (edgeOf.has(id) ? edgeOf.get(id) : id))
          .filter((id): id is string => id !== null && id !== undefined),
      ),
    }),
  }
}
