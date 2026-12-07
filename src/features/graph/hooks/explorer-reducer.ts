import type { NeighborsResult } from '@/api/graph'

import type { GraphEdge, GraphFilter, GraphNode, QueryResult, QueryScope, Subgraph } from '../types'

/** 지금 강조 중인 질의 (결과에서 다시 물은 것) */
export interface ActiveQuery {
  question: string
  scope: QueryScope
  /** 에이전트가 함께 내려 준 안내(범위 완화 · 인원 절단 · 집계 안내 등) */
  notes: string[]
  /** 필터로 숨긴 사람도 그대로 둠 — 보여 줄 때 거름 (필터를 풀면 다시 보이게) */
  items: QueryResult['items']
  nodes: Set<string>
  edges: Set<string>
  /** 질문 기록에서 몇 번째 후속 질문인지 (1부터. 0은 처음 검색) */
  turn: number
}

/** 질문 기록에 남은 후속 질문 하나 (기록을 누르면 이 답을 다시 강조) */
export interface HistoryTurn {
  result: QueryResult
  askedAt: Date
  /** 답을 받았을 때 펼쳐 둔 그래프 · 열어 둔 사업. 기록으로 돌아가면 그 뒤에 펼친 노드 · 선은 빼고 이걸로 바꿈 */
  graph: Pick<ExplorerState, 'nodes' | 'edges' | 'visible' | 'opened'>
  /** 물었을 때의 필터. 기록으로 돌아가면 필터도 이걸로 되돌림 (지금 필터로 거르면 기록과 그래프가 달라짐) */
  filter: GraphFilter
}

/** 마지막 동작 — 화면 읽기 도구 안내 문구는 그릴 때 지금 필터로 만듦 */
export type LastAction =
  | { type: 'none' }
  | { type: 'expanded'; id: string; added: string[]; total: number; truncated: boolean }
  | { type: 'queried'; question: string }
  | { type: 'failed'; message: string }
  | { type: 'reset' }
  | { type: 'collapsed'; id: string; removed: string[] }

/** '+N' 묶음 카드를 눌러 펼쳤을 때 오른쪽 결과 인물 목록을 그 묶음 구성원으로만 좁히기 위한 정보 */
export interface SelectedCluster {
  hubId: string
  hubName: string
  memberIds: string[]
}

export interface ExplorerState {
  /** 지금까지 받아 온 노드 · 선 (펼치거나 질의로 받은 것 포함) */
  nodes: Map<string, GraphNode>
  edges: Map<string, GraphEdge>
  /** 화면에 펼쳐 둔 노드 — 필터로 숨긴 사람도 들어 있음 (그릴 때 거름) */
  visible: Set<string>
  selectedId: string | null
  /** 묶음 카드 클릭으로 선택한 경우 그 묶음 구성원 정보 (일반 노드 선택 · 해제 시 비움) */
  selectedCluster: SelectedCluster | null
  query: ActiveQuery | null
  /** 답을 받은 후속 질문 (오래된 것부터). 처음으로를 눌러도 남음 */
  history: HistoryTurn[]
  /** 질의를 하거나 지울 때 · 검색 근거만 보기를 바꿀 때마다 늘어남 — 바뀌면 화면을 다시 맞춤 */
  queryVersion: number
  /** 고른 노드로 화면을 옮겨 달라고 할 때마다 늘어남 (키보드로 질의 답 인물을 고를 때 · 그래프에서 노드를 누를 때) */
  revealVersion: number
  /** 검색 근거(질의 중이면 그 답)만 보기 */
  pathOnly: boolean
  /** 눌러서 연 사업 — 나머지 사업은 단계 프로젝트를 사업 하나로 묶어서 보임 (사업이나 그 프로젝트를 누르면 엶) */
  opened: Set<string>
  /** 사람 노드 묶기 방식 — auto면 임계치(15명) 초과 시 자동 묶기, on/off는 사용자가 직접 지정 */
  clusterMode: 'auto' | 'on' | 'off'
  /** 눌러서 펼친 사람 묶음의 허브 id */
  openClusters: Set<string>
  /** 노드마다 그 노드를 펼쳐서 새로 보이게 된 노드 — 접을 때 이것만 다시 숨김 */
  expansions: Map<string, string[]>
  /** 뒤로 가기 — 노드를 펼치거나 질의하기 직전 모습 (최근 것이 끝) */
  back: Snapshot[]
  last: LastAction
}

/** 뒤로 가기로 돌아갈 모습 */
// nodes · edges도 함께 — 질문 기록으로 돌아간 뒤에는 받아 둔 노드가 그 기록 것으로 바뀌어서, visible만 되돌리면 없는 노드를 가리킴
// 필터도 함께 — 질문 기록으로 돌아가면 필터가 그때 것으로 바뀌어서, 되돌릴 때 필터도 되돌려야 그래프와 맞음
type Snapshot = Pick<
  ExplorerState,
  | 'nodes'
  | 'edges'
  | 'visible'
  | 'selectedId'
  | 'selectedCluster'
  | 'query'
  | 'opened'
  | 'openClusters'
  | 'expansions'
> & { filter: GraphFilter }
/** 뒤로 가기를 몇 단계까지 기억할지 */
const BACK_LIMIT = 30

type ExplorerAction =
  /** 아래 카드 · 결과 목록에서 고르기 (질의 강조는 그대로). reveal이면 그 노드로 화면을 옮김. openClusterHub가 있으면 묶음을 함께 엶 */
  | {
      type: 'select'
      id: string | null
      reveal?: boolean
      openClusterHub?: string
      /** 묶음을 함께 열 때 뒤로 가기에 남길 지금 필터 */
      filter?: GraphFilter
    }
  /** 그래프에서 노드를 누름 — 질의 강조를 끝내고 탐색으로 */
  /** repeated: 그래프에서 방금 누른 노드를 또 누름 */
  | { type: 'pick'; id: string; repeated?: boolean; filter: GraphFilter }
  /** 사람 묶음 카드를 눌러 펼침 */
  | { type: 'openCluster'; cluster: SelectedCluster; filter: GraphFilter }
  /** 툴바 '묶어 보기' 토글 */
  | { type: 'setClusterMode'; mode: 'on' | 'off' }
  | { type: 'expanded'; id: string; neighbors: NeighborsResult }
  | { type: 'queried'; result: QueryResult; askedAt: Date; filter: GraphFilter }
  /** 질문 기록에서 그 후속 질문의 답으로 돌아감 (turn은 1부터) */
  | { type: 'restore'; turn: number; filter: GraphFilter }
  | { type: 'failed'; message: string }
  | { type: 'reset'; graph: Subgraph }
  /** 검색 근거만 보기 켜고 끄기 — 화면을 다시 맞춤 */
  | { type: 'pathOnly'; on: boolean }
  /** 직전 펼치기 · 질의 전으로 되돌림 */
  | { type: 'back' }
  /** 고른 노드에서 펼친 것을 접음 (그 아래로 더 펼친 것까지) */
  | { type: 'collapse'; id: string; filter: GraphFilter }

export const initialExplorerState = (graph: Subgraph): ExplorerState => ({
  nodes: new Map(graph.nodes.map((n) => [n.id, n])),
  edges: new Map(graph.edges.map((e) => [e.id, e])),
  visible: new Set(graph.nodes.map((n) => n.id)),
  selectedId: null,
  selectedCluster: null,
  query: null,
  history: [],
  queryVersion: 0,
  revealVersion: 0,
  pathOnly: false,
  opened: new Set(),
  clusterMode: 'auto',
  openClusters: new Set(),
  expansions: new Map(),
  back: [],
  last: { type: 'none' },
})

/** 받은 그래프를 합쳐 화면에 펼침 — 새로 펼친 노드 id를 따로 돌려줌 */
function merge(state: ExplorerState, graph: Subgraph) {
  const visible = new Set(state.visible)
  const added = graph.nodes.map((n) => n.id).filter((id) => !visible.has(id))
  added.forEach((id) => visible.add(id))
  return {
    merged: {
      nodes: new Map([...state.nodes, ...graph.nodes.map((n) => [n.id, n] as const)]),
      edges: new Map([...state.edges, ...graph.edges.map((e) => [e.id, e] as const)]),
      visible,
    },
    added,
  }
}

/** 지금 모습을 뒤로 가기에 쌓음 (filter: 지금 필터) */
const pushBack = (state: ExplorerState, filter: GraphFilter): Snapshot[] =>
  [
    ...state.back,
    {
      nodes: state.nodes,
      edges: state.edges,
      visible: state.visible,
      selectedId: state.selectedId,
      selectedCluster: state.selectedCluster,
      query: state.query,
      opened: state.opened,
      openClusters: state.openClusters,
      expansions: state.expansions,
      filter,
    },
  ].slice(-BACK_LIMIT)

/**
 * 노드를 접으면 숨길 노드 — 그 노드를 펼쳐 나온 것과, 그것들을 또 펼쳐 나온 것까지
 * 처음 검색 결과 · 질의 답 · 다른 노드를 펼쳐서도 나온 노드는 남김
 */
export function collapseTargets(state: ExplorerState, id: string): Set<string> {
  const removed = new Set<string>()
  const stack = [id]
  const seen = new Set<string>()
  while (stack.length > 0) {
    const current = stack.pop()!
    if (seen.has(current)) continue
    seen.add(current)
    for (const child of state.expansions.get(current) ?? []) {
      if (child === id || !state.visible.has(child)) continue
      removed.add(child)
      stack.push(child)
    }
  }
  for (const [owner, list] of state.expansions) {
    if (owner === id || removed.has(owner) || !state.visible.has(owner)) continue
    for (const child of list) removed.delete(child)
  }
  for (const node of state.query?.nodes ?? []) removed.delete(node)
  return removed
}

/** 누른 노드가 사업이면 그 사업, 프로젝트면 그 프로젝트의 사업을 엶 (묶어 두면 누른 프로젝트가 사업 안으로 사라짐) */
function openFor(state: ExplorerState, id: string) {
  const kind = state.nodes.get(id)?.kind
  const opened = new Set(state.opened)
  if (kind === 'program') opened.add(id)
  if (kind === 'project') {
    for (const edge of state.edges.values()) {
      if (edge.type === 'IN_PROGRAM' && edge.source === id) opened.add(edge.target)
    }
  }
  return opened
}

/** 질의 답을 강조함 (새로 받은 답 · 기록에서 고른 답 같이 씀). 펼친 그래프는 부르는 쪽이 state에 넣어 줌 */
function showQuery(state: ExplorerState, result: QueryResult, turn: number): ExplorerState {
  return {
    ...state,
    selectedId: null,
    selectedCluster: null,
    query: {
      question: result.question,
      scope: result.scope,
      notes: result.notes,
      items: result.items,
      nodes: new Set(result.graph.nodes.map((n) => n.id)),
      edges: new Set(result.graph.edges.map((e) => e.id)),
      turn,
    },
    queryVersion: state.queryVersion + 1,
    last: { type: 'queried', question: result.question },
  }
}

export function explorerReducer(state: ExplorerState, action: ExplorerAction): ExplorerState {
  switch (action.type) {
    case 'select': {
      const openClusters = action.openClusterHub
        ? new Set([...state.openClusters, action.openClusterHub])
        : state.openClusters
      return {
        ...state,
        selectedId: action.id,
        selectedCluster: null,
        openClusters,
        revealVersion:
          action.reveal || action.openClusterHub ? state.revealVersion + 1 : state.revealVersion,
        // 목록에서 묶인 사람을 골라 묶음이 열리면 '+N'을 누른 것처럼 뒤로 가기로 접을 수 있게
        back: action.openClusterHub && action.filter ? pushBack(state, action.filter) : state.back,
      }
    }
    case 'openCluster': {
      const openClusters = new Set(state.openClusters)
      openClusters.add(action.cluster.hubId)
      return {
        ...state,
        selectedId: action.cluster.hubId,
        selectedCluster: action.cluster,
        openClusters,
        revealVersion: state.revealVersion + 1,
        back: pushBack(state, action.filter),
      }
    }
    case 'setClusterMode':
      return {
        ...state,
        clusterMode: action.mode,
        openClusters: new Set(),
        selectedId: null,
        selectedCluster: null,
        queryVersion: state.queryVersion + 1,
      }
    case 'pick':
      // 그래프에서 방금 누른 노드를 또 누르면 화면만 다시 맞춤 (뒤로 가기에 바뀐 게 없는 단계가 쌓이지 않게)
      // 단, 묶음 클릭 직후 해당 허브 자체를 누른 경우는 묶음 범위를 풀고 허브 전체를 선택해야 하므로 통과시킴
      if (
        action.repeated &&
        action.id === state.selectedId &&
        state.selectedCluster === null &&
        (state.query === null || state.pathOnly)
      ) {
        return { ...state, revealVersion: state.revealVersion + 1 }
      }
      // 누른 노드와 이웃이 가운데 오게 화면을 맞춤. 앞에서 펼친 건 그대로 둠 (뒤로 가기로 되돌림)
      return {
        ...state,
        selectedId: action.id,
        selectedCluster: null,
        // 근거만 보기 중이면 후속 질문 답을 그대로 둠 (풀면 처음 검색 근거로 바뀌어 누른 답 노드가 숨겨짐)
        query: state.pathOnly ? state.query : null,
        revealVersion: state.revealVersion + 1,
        opened: openFor(state, action.id),
        back: pushBack(state, action.filter),
      }
    case 'expanded': {
      const { merged, added } = merge(state, action.neighbors)
      const expansions = new Map(state.expansions)
      if (added.length > 0)
        expansions.set(action.id, [...(expansions.get(action.id) ?? []), ...added])
      const next = { ...state, ...merged, expansions }
      // 누를 때는 프로젝트의 사업을 몰랐을 수 있어서, 이웃을 받은 뒤 다시 엶 (안 그러면 누른 프로젝트가 사업 안으로 사라짐)
      return {
        ...next,
        opened: openFor(next, action.id),
        last: {
          type: 'expanded',
          id: action.id,
          added,
          total: action.neighbors.total,
          truncated: action.neighbors.truncated,
        },
      }
    }
    case 'queried': {
      const { merged } = merge(state, action.result.graph)
      const graph = { ...merged, opened: state.opened }
      const { result, askedAt, filter } = action
      const history = [...state.history, { result, askedAt, graph, filter }]
      return showQuery(
        { ...state, ...graph, history, back: pushBack(state, filter) },
        action.result,
        history.length,
      )
    }
    case 'restore': {
      const turn = state.history[action.turn - 1]
      return turn
        ? showQuery(
            { ...state, ...turn.graph, back: pushBack(state, action.filter) },
            turn.result,
            action.turn,
          )
        : state
    }
    case 'failed':
      return { ...state, last: { type: 'failed', message: action.message } }
    case 'reset':
      return {
        ...initialExplorerState(action.graph),
        history: state.history,
        // 맞춤 번호는 계속 늘림. 0으로 돌리면 화면 맞춤이 생략돼서, 노드가 그대로인 채(답이 처음 그래프와 같을 때)
        // 끌어 둔 화면이 처음 그래프로 안 돌아옴
        queryVersion: state.queryVersion + 1,
        revealVersion: state.revealVersion,
        pathOnly: state.pathOnly,
        last: { type: 'reset' },
      }
    case 'pathOnly':
      return { ...state, pathOnly: action.on, queryVersion: state.queryVersion + 1 }
    case 'back': {
      const previous = state.back.at(-1)
      if (!previous) return state
      // 화면을 다시 맞춤 (되돌린 모습이 보이게)
      // 필터는 SearchResultView가 되돌림 (useGraphExplorer의 back이 돌려줌)
      return {
        ...state,
        nodes: previous.nodes,
        edges: previous.edges,
        visible: previous.visible,
        selectedId: previous.selectedId,
        selectedCluster: previous.selectedCluster,
        query: previous.query,
        opened: previous.opened,
        openClusters: previous.openClusters,
        expansions: previous.expansions,
        back: state.back.slice(0, -1),
        queryVersion: state.queryVersion + 1,
        last: { type: 'none' },
      }
    }
    case 'collapse': {
      // 접는 것 세 가지 — 눌러서 받아 온 이웃, 연 사업의 단계 프로젝트, 연 사람 묶음
      const removed = collapseTargets(state, action.id)
      const opened = new Set([...state.opened].filter((id) => id !== action.id && !removed.has(id)))
      const openClusters = new Set(
        [...state.openClusters].filter((hub) => hub !== action.id && !removed.has(hub)),
      )
      if (
        removed.size === 0 &&
        opened.size === state.opened.size &&
        openClusters.size === state.openClusters.size
      ) {
        return state
      }
      const visible = new Set([...state.visible].filter((id) => !removed.has(id)))
      const expansions = new Map(
        [...state.expansions].filter(([owner]) => owner !== action.id && !removed.has(owner)),
      )
      // 접은 노드를 고른 채로 두고 화면을 다시 맞춤 (뒤로 가기로 다시 펼친 모습으로)
      return {
        ...state,
        visible,
        expansions,
        opened,
        openClusters,
        selectedId: action.id,
        selectedCluster: null,
        revealVersion: state.revealVersion + 1,
        back: pushBack(state, action.filter),
        last: { type: 'collapsed', id: action.id, removed: [...removed] },
      }
    }
  }
}
