import type { GraphEdge, GraphFilter, GraphNode, QueryResult, QueryScope, Subgraph } from '../types'

/** 지금 강조 중인 질의 (결과에서 다시 물은 것) */
export interface ActiveQuery {
  question: string
  scope: QueryScope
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
  /** 답을 받았을 때 펼쳐 둔 그래프. 기록으로 돌아가면 그 뒤에 펼친 노드 · 선은 빼고 이걸로 바꿈 */
  graph: Pick<ExplorerState, 'nodes' | 'edges' | 'visible'>
  /** 물었을 때의 필터. 기록으로 돌아가면 필터도 이걸로 되돌림 (지금 필터로 거르면 기록과 그래프가 달라짐) */
  filter: GraphFilter
}

/** 마지막 동작 — 화면 읽기 도구 안내 문구는 그릴 때 지금 필터로 만듦 */
export type LastAction =
  | { type: 'none' }
  | { type: 'expanded'; id: string; added: string[] }
  | { type: 'queried'; question: string }
  | { type: 'failed'; message: string }
  | { type: 'reset' }

export interface ExplorerState {
  /** 지금까지 받아 온 노드 · 선 (펼치거나 질의로 받은 것 포함) */
  nodes: Map<string, GraphNode>
  edges: Map<string, GraphEdge>
  /** 화면에 펼쳐 둔 노드 — 필터로 숨긴 사람도 들어 있음 (그릴 때 거름) */
  visible: Set<string>
  selectedId: string | null
  query: ActiveQuery | null
  /** 답을 받은 후속 질문 (오래된 것부터). 처음으로를 눌러도 남음 */
  history: HistoryTurn[]
  /** 질의를 하거나 지울 때 · 검색 근거만 보기를 바꿀 때마다 늘어남 — 바뀌면 화면을 다시 맞춤 */
  queryVersion: number
  /** 고른 노드로 화면을 옮겨 달라고 할 때마다 늘어남 (키보드로 질의 답 인물을 고를 때 · 그래프에서 노드를 누를 때) */
  revealVersion: number
  /** 검색 근거(질의 중이면 그 답)만 보기 */
  pathOnly: boolean
  /** 처음 검색 결과 그래프의 노드 — 펼친 걸 접어도 늘 남음 */
  base: Set<string>
  /**
   * 지금 펼쳐 둔 노드 하나 — 한 번에 하나만 펼침 (다른 노드를 누르면 앞에서 펼친 건 접힘)
   * 사업이면 묶어 둔 단계 프로젝트도 펼침
   */
  expandedId: string | null
  last: LastAction
}

type ExplorerAction =
  /** 아래 카드 · 결과 목록에서 고르기 (질의 강조는 그대로). reveal이면 그 노드로 화면을 옮김 */
  | { type: 'select'; id: string | null; reveal?: boolean }
  /** 그래프에서 노드를 누름 — 질의 강조를 끝내고 탐색으로 */
  | { type: 'pick'; id: string }
  | { type: 'expanded'; id: string; neighbors: Subgraph }
  | { type: 'queried'; result: QueryResult; askedAt: Date; filter: GraphFilter }
  /** 질문 기록에서 그 후속 질문의 답으로 돌아감 (turn은 1부터) */
  | { type: 'restore'; turn: number }
  | { type: 'failed'; message: string }
  | { type: 'reset'; graph: Subgraph }
  /** 검색 근거만 보기 켜고 끄기 — 화면을 다시 맞춤 */
  | { type: 'pathOnly'; on: boolean }

export const initialExplorerState = (graph: Subgraph): ExplorerState => ({
  nodes: new Map(graph.nodes.map((n) => [n.id, n])),
  edges: new Map(graph.edges.map((e) => [e.id, e])),
  visible: new Set(graph.nodes.map((n) => n.id)),
  selectedId: null,
  query: null,
  history: [],
  queryVersion: 0,
  revealVersion: 0,
  pathOnly: false,
  base: new Set(graph.nodes.map((n) => n.id)),
  expandedId: null,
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

/** 처음 검색 결과 + 그 노드와 바로 이어진 노드 (지금까지 받아 온 것 중) */
function focusVisible(state: Pick<ExplorerState, 'base' | 'edges'>, id: string) {
  const visible = new Set([...state.base, id])
  for (const edge of state.edges.values()) {
    if (edge.source === id) visible.add(edge.target)
    if (edge.target === id) visible.add(edge.source)
  }
  return visible
}

/** 질의 답을 강조함 (새로 받은 답 · 기록에서 고른 답 같이 씀). 펼친 그래프는 부르는 쪽이 state에 넣어 줌 */
function showQuery(state: ExplorerState, result: QueryResult, turn: number): ExplorerState {
  return {
    ...state,
    selectedId: null,
    query: {
      question: result.question,
      scope: result.scope,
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
    case 'select':
      return {
        ...state,
        selectedId: action.id,
        revealVersion: action.reveal ? state.revealVersion + 1 : state.revealVersion,
      }
    case 'pick':
      // 누른 노드와 이웃이 가운데 오게 화면을 맞춤
      return {
        ...state,
        selectedId: action.id,
        query: null,
        revealVersion: state.revealVersion + 1,
        // 앞에서 펼친 건 접고 이 노드만 펼침 (이웃은 이미 받아 둔 만큼 바로, 나머지는 응답이 오면)
        expandedId: action.id,
        visible: focusVisible(state, action.id),
      }
    case 'expanded': {
      const { merged } = merge(state, action.neighbors)
      // 그 사이 다른 노드를 눌렀으면 받아 두기만 하고 펼치지 않음
      if (action.id !== state.expandedId) {
        return { ...state, nodes: merged.nodes, edges: merged.edges }
      }
      const visible = focusVisible({ base: state.base, edges: merged.edges }, action.id)
      const added = [...visible].filter((id) => !state.visible.has(id))
      return {
        ...state,
        nodes: merged.nodes,
        edges: merged.edges,
        visible,
        last: { type: 'expanded', id: action.id, added },
      }
    }
    case 'queried': {
      const { merged: graph } = merge(state, action.result.graph)
      const { result, askedAt, filter } = action
      const history = [...state.history, { result, askedAt, graph, filter }]
      return showQuery({ ...state, ...graph, history }, action.result, history.length)
    }
    case 'restore': {
      const turn = state.history[action.turn - 1]
      return turn
        ? showQuery({ ...state, ...turn.graph, expandedId: null }, turn.result, action.turn)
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
  }
}
