import { edgeRoles, type GraphEdge, type GraphNode, type NodeKind } from '../types'
import type { CollapsedGraph, IdSets } from './collapse-phases'

/** 이 인원을 넘으면 기본으로 사람 노드를 묶어서 표시 */
export const PERSON_CLUSTER_THRESHOLD = 15
/** 한 허브에 최소 이 인원 이상이 단독으로 묶일 때만 묶음 카드로 합침 */
export const MIN_CLUSTER_MEMBERS = 3

const CLUSTER_PREFIX = 'cluster:person:'

/** 묶인 사람 카드의 메타 정보 (카드 표시 · 클릭 펼침용) */
export interface PersonClusterMeta {
  hubId: string
  hubName: string
  hubKind: Exclude<NodeKind, 'person'>
  memberIds: string[]
  sampleNames: string[]
  count: number
  hasResult: boolean
}

export interface CollapsedPeopleGraph extends CollapsedGraph {
  /** 묶음 노드 id → 메타 정보 */
  clusters: Map<string, PersonClusterMeta>
  /** 묶인 사람 id → 그 사람이 속한 허브 id (목록에서 사람을 고를 때 해당 묶음을 여는 데 씀) */
  hubOfPerson: Map<string, string>
  /** 여러 프로젝트·사업에 걸쳐 있어 묶지 않고 바깥에 남긴 다리 인재 id */
  bridgeIds: Set<string>
  /** 묶을 수 있는 그룹이 하나라도 있는지 (툴바 '묶어 보기' 표시 기준) */
  canCluster: boolean
  /** 현재 화면 대상 사람 수 (임계치 자동 전환 기준) */
  personCount: number
}

export const personClusterId = (hubId: string) => `${CLUSTER_PREFIX}${hubId}`

export const isPersonClusterId = (id: string) => id.startsWith(CLUSTER_PREFIX)

export const personClusterHubId = (id: string) =>
  isPersonClusterId(id) ? id.slice(CLUSTER_PREFIX.length) : null

/** 주 허브(프로젝트 · 사업 · 고객사 · 도메인)와 보조 허브(기술)를 구분 */
const PRIMARY_HUB_KINDS = new Set<NodeKind>(['project', 'program', 'client', 'domain'])
const HUB_PRIORITY: Record<Exclude<NodeKind, 'person'>, number> = {
  project: 0,
  program: 1,
  client: 2,
  domain: 3,
  skill: 4,
}

interface PartitionResult {
  groups: Map<string, GraphNode[]>
  bridgeIds: Set<string>
  personCount: number
}

/**
 * 사람 노드마다 연결된 허브를 조사해 묶음 후보와 다리 인재로 나눔
 * - 주 허브(프로젝트·사업·고객사·도메인)가 2개 이상이면 다리 인재 → 묶지 않고 바깥에 노출
 * - 주 허브가 1개면 그 허브에 배정
 * - 주 허브 없이 기술 허브만 1개면 그 기술 허브에 배정
 */
function partitionPeople(nodes: GraphNode[], edges: GraphEdge[]): PartitionResult {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const people = nodes.filter((node) => node.kind === 'person')
  const hubsOf = new Map<string, Map<string, GraphNode>>()

  for (const edge of edges) {
    const a = byId.get(edge.source)
    const b = byId.get(edge.target)
    if (!a || !b) continue
    if (a.kind === 'person' && b.kind !== 'person') {
      const map = hubsOf.get(a.id) ?? new Map<string, GraphNode>()
      map.set(b.id, b)
      hubsOf.set(a.id, map)
    } else if (b.kind === 'person' && a.kind !== 'person') {
      const map = hubsOf.get(b.id) ?? new Map<string, GraphNode>()
      map.set(a.id, a)
      hubsOf.set(b.id, map)
    }
  }

  const groups = new Map<string, GraphNode[]>()
  const bridgeIds = new Set<string>()

  for (const person of people) {
    const hubs = [...(hubsOf.get(person.id)?.values() ?? [])]
    const primaryHubs = hubs.filter((hub) => PRIMARY_HUB_KINDS.has(hub.kind))

    // 프로젝트·사업 등 주 허브가 2개 이상이면 교차 참여자(다리 인재)로 남겨 둠
    if (primaryHubs.length >= 2) {
      bridgeIds.add(person.id)
      continue
    }

    let chosen: GraphNode | undefined
    if (primaryHubs.length === 1) {
      chosen = primaryHubs[0]
    } else if (hubs.length === 1) {
      chosen = hubs[0]
    } else if (hubs.length > 1) {
      // 기술만 여러 개인 경우 가장 우선순위가 높은 허브 하나를 택하지 않고 교차 인재로 남김
      const sorted = [...hubs].sort(
        (a, b) =>
          HUB_PRIORITY[a.kind as Exclude<NodeKind, 'person'>] -
          HUB_PRIORITY[b.kind as Exclude<NodeKind, 'person'>],
      )
      if (sorted[0] && sorted[1] && sorted[0].kind === sorted[1].kind) {
        bridgeIds.add(person.id)
        continue
      }
      chosen = sorted[0]
    }

    if (!chosen) continue
    const list = groups.get(chosen.id)
    if (list) list.push(person)
    else groups.set(chosen.id, [person])
  }

  return { groups, bridgeIds, personCount: people.length }
}

/** 묶음 카드와 허브·기술을 잇는 대표 선 이름 */
function clusterEdgeLabel(
  first: GraphEdge,
  memberCount: number,
  roles: string[],
  isTargetHub: boolean,
) {
  if (first.type === 'PARTICIPATED_IN') {
    const count = isTargetHub ? `${memberCount}명` : ''
    const roleText = roles.length > 0 && roles.length <= 2 ? roles.join(', ') : ''
    return [count, roleText].filter(Boolean).join(' · ') || `${memberCount}명`
  }
  if (first.type === 'PRE_HIRE_SERVED') return `입사 전 · ${memberCount}명`
  // 사람–기술 연결은 항상 보유라 글자 없이 선만 이음
  if (first.type === 'HAS_SKILL') return ''
  if (first.type === 'WORKED_WITH') return `협업 · ${memberCount}명`
  return `${memberCount}명`
}

export interface CollapsePeopleOptions {
  /** 사용자가 펼쳐 둔 허브 id */
  openClusters: ReadonlySet<string>
  /** 강조 근거 선 id (근거와 비근거 선을 따로 묶음) */
  evidence: ReadonlySet<string>
  /** 검색 결과에 든 사람 id (묶음 카드 스타일 강조용) */
  resultIds: ReadonlySet<string>
  /** 묶기 활성화 여부 (false면 후보 계산만 하고 노드는 그대로 반환) */
  enabled: boolean
  /** 필터로 끈 역할 */
  offRoles?: ReadonlySet<string>
}

/**
 * 인원이 많을 때 같은 프로젝트·사업·기술에 단독으로 속한 사람들을 '+N' 묶음 카드로 합침.
 * 여러 프로젝트에 걸친 교차 인재(다리 역할)는 묶지 않고 바깥에 남겨 핵심 연결이 바로 보이게 함.
 */
export function collapsePeople(
  nodes: GraphNode[],
  edges: GraphEdge[],
  { openClusters, evidence, resultIds, enabled, offRoles = new Set() }: CollapsePeopleOptions,
): CollapsedPeopleGraph {
  const { groups, bridgeIds, personCount } = partitionPeople(nodes, edges)
  const canCluster = [...groups.values()].some((members) => members.length >= MIN_CLUSTER_MEMBERS)

  if (!enabled || !canCluster) {
    return {
      nodes,
      edges,
      labels: new Map(),
      clusters: new Map(),
      hubOfPerson: new Map(),
      bridgeIds: enabled ? bridgeIds : new Set(),
      canCluster,
      personCount,
      remap: (sets) => sets,
    }
  }

  const byId = new Map(nodes.map((node) => [node.id, node]))
  // 묶인 사람 id → 묶음 노드 id
  const merged = new Map<string, string>()
  const hubOfPerson = new Map<string, string>()
  const clusters = new Map<string, PersonClusterMeta>()
  const syntheticNodes: GraphNode[] = []

  for (const [hubId, members] of groups) {
    if (members.length < MIN_CLUSTER_MEMBERS || openClusters.has(hubId)) continue
    const hub = byId.get(hubId)
    if (!hub || hub.kind === 'person') continue

    const cid = personClusterId(hubId)
    const memberIds = members.map((member) => member.id)
    for (const memberId of memberIds) {
      merged.set(memberId, cid)
      hubOfPerson.set(memberId, hubId)
    }

    const meta: PersonClusterMeta = {
      hubId,
      hubName: hub.name,
      hubKind: hub.kind,
      memberIds,
      sampleNames: members.slice(0, 3).map((member) => member.name),
      count: members.length,
      hasResult: memberIds.some((id) => resultIds.has(id)),
    }
    clusters.set(cid, meta)
    syntheticNodes.push({
      id: cid,
      kind: 'person',
      name: `${hub.name} ${hub.kind === 'skill' ? '보유자' : '참여자'}`,
      attrs: {
        startYm: null,
        hireYm: null,
        careerYears: null,
        projectCount: members.length,
        colleagueCount: 0,
        topSkills: [],
      },
    })
  }

  if (merged.size === 0) {
    return {
      nodes,
      edges,
      labels: new Map(),
      clusters,
      hubOfPerson,
      bridgeIds,
      canCluster,
      personCount,
      remap: (sets) => sets,
    }
  }

  const edgeOf = new Map<string, string | null>()
  const bundled = new Map<
    string,
    { first: GraphEdge; members: GraphEdge[]; people: Set<string>; targetHubId: string }
  >()
  const kept: GraphEdge[] = []

  for (const edge of edges) {
    const source = merged.get(edge.source) ?? edge.source
    const target = merged.get(edge.target) ?? edge.target
    if (source === edge.source && target === edge.target) {
      kept.push(edge)
      continue
    }
    // 같은 묶음 안 사람끼리의 협업 선은 묶음 안으로 숨김
    if (source === target) {
      edgeOf.set(edge.id, null)
      continue
    }
    const id = `${source}~${edge.type}~${target}${evidence.has(edge.id) ? '~근거' : ''}`
    edgeOf.set(edge.id, id)
    const personId = merged.has(edge.source) ? edge.source : edge.target
    const otherId = source === merged.get(edge.source) ? target : source
    const entry = bundled.get(id)
    if (entry) {
      entry.members.push(edge)
      entry.people.add(personId)
    } else {
      bundled.set(id, {
        first: { ...edge, id, source, target },
        members: [edge],
        people: new Set([personId]),
        targetHubId: otherId,
      })
    }
  }

  const labels = new Map<string, string>()
  for (const [id, { first, members, people, targetHubId }] of bundled) {
    const roles = [...new Set(members.flatMap(edgeRoles))].filter((role) => !offRoles.has(role))
    const clusterMeta = clusters.get(first.source) ?? clusters.get(first.target)
    const isTargetHub = clusterMeta?.hubId === targetHubId
    labels.set(id, clusterEdgeLabel(first, people.size, roles, isTargetHub))
  }

  const remap = ({ nodes: nodeIds, edges: edgeIds }: IdSets): IdSets => ({
    nodes: new Set([...nodeIds].map((id) => merged.get(id) ?? id)),
    edges: new Set(
      [...edgeIds]
        .map((id) => (edgeOf.has(id) ? edgeOf.get(id) : id))
        .filter((id): id is string => id !== null && id !== undefined),
    ),
  })

  return {
    nodes: [...nodes.filter((node) => !merged.has(node.id)), ...syntheticNodes],
    edges: [...kept, ...[...bundled.values()].map(({ first }) => first)],
    labels,
    clusters,
    hubOfPerson,
    bridgeIds,
    canCluster,
    personCount,
    remap,
  }
}
