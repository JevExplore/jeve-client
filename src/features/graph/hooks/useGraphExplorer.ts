import { useMemo, useReducer, useRef } from 'react'

import { questionTextSchema } from '@/features/search'

import { getNeighbors, queryGraph } from '../api/graph-api'
import { relationLabel, type CardKind } from '../constants'
import type { Filters, SearchResult } from '../types'
import { describeLastAction } from '../utils/explorer-status'
import { sameFilters } from '../utils/filter'
import {
  edgeLook,
  nodeLook,
  type CanvasEdge,
  type CanvasNode,
  type Highlight,
} from '../utils/looks'
import { explorerReducer, initialExplorerState } from './explorer-reducer'

/**
 * 관계 그래프 탐색 상태 (graph-lab "Cytoscape + 카드"와 같은 동작)
 * - 처음엔 검색 결과 경로만 보이고, 경로 선을 강조
 * - 노드를 누르면 고르고 이웃을 펼침 (서버에 이웃 질의) · 빈 곳을 누르면 다시 경로 강조
 * - 결과에서 다시 물으면 (관계 질의) 답만 강조하고 나머지는 흐리게
 * - 처음으로: 결과 그래프만 남김
 * 필터(hidden)는 상태에 넣지 않고 그릴 때만 적용 — 응답이 늦게 와도 지금 필터 기준으로 보임
 * @param hidden 필터로 숨길 결과 인물
 * @param filters 지금 필터. 후속 질문 기록에 같이 남기고, 기록으로 돌아가면 SearchResultView가 되돌림
 */
export function useGraphExplorer(result: SearchResult, hidden: Set<string>, filters: Filters) {
  const [state, dispatch] = useReducer(explorerReducer, result.graph, initialExplorerState)
  // 처음으로를 누르면 늘어남 — 그 전에 보낸 요청의 응답은 모두 버림
  const generationRef = useRef(0)
  // 질의 · 노드 누르기 · 강조 지우기마다 늘어남 — 마지막 질의의 응답만 반영 (먼저 보낸 질의가 늦게 와도 덮지 않게)
  const queryTicketRef = useRef(0)

  const path = useMemo(
    () => ({
      nodes: new Set(result.graph.nodes.map((n) => n.id)),
      edges: new Set(result.graph.edges.map((e) => e.id)),
    }),
    [result],
  )
  const resultIds = useMemo(() => new Set(result.people.map((p) => p.id)), [result])
  // 필터로 숨긴 사람을 골라 둔 상태였다면 고른 것도 풂
  const selected = state.selectedId && !hidden.has(state.selectedId) ? state.selectedId : null
  const { query } = state

  const nodes = useMemo<CanvasNode[]>(() => {
    const highlight: Highlight = { selected, query, path }
    return [...state.visible]
      .filter((id) => !hidden.has(id))
      .map((id) => {
        const node = state.nodes.get(id)!
        const card: CardKind = node.kind === 'person' && resultIds.has(id) ? 'result' : node.kind
        return { ...node, card, look: nodeLook(id, highlight) }
      })
  }, [state.visible, state.nodes, hidden, selected, query, path, resultIds])

  const edges = useMemo<CanvasEdge[]>(() => {
    const highlight: Highlight = { selected, query, path }
    const shown = new Set(nodes.map((n) => n.id))
    return [...state.edges.values()]
      .filter((e) => shown.has(e.source) && shown.has(e.target))
      .map((edge) => ({ ...edge, label: relationLabel(edge), look: edgeLook(edge, highlight) }))
  }, [nodes, state.edges, selected, query, path])

  // 답 목록은 필터로 숨긴 사람을 뺌
  const visibleQuery = useMemo(
    () =>
      query && {
        question: query.question,
        scope: query.scope,
        items: query.items.filter((item) => !hidden.has(item.id)),
      },
    [query, hidden],
  )
  // 질의 답에 든 사람 — 아래 카드 줄에서 나머지를 흐리게
  const matchedIds = useMemo(
    () => (visibleQuery ? new Set(visibleQuery.items.map((item) => item.id)) : null),
    [visibleQuery],
  )
  // 화면을 맞출 때 꼭 보이게 할 것 — 고른 노드, 질의 답, 아니면 (숨기지 않은) 결과 인물 전부
  const focusIds = useMemo(() => {
    if (selected) return [selected]
    if (visibleQuery) return visibleQuery.items.map((item) => item.id)
    return result.people.map((p) => p.id).filter((id) => !hidden.has(id))
  }, [selected, visibleQuery, result, hidden])

  /** 응답이 와도 그 사이 처음으로를 눌렀거나 isCurrent가 false면 버림 */
  const request = async <T>(
    promise: Promise<T>,
    apply: (value: T) => void,
    failure: string,
    isCurrent: () => boolean = () => true,
  ) => {
    const generation = generationRef.current
    const fresh = () => generation === generationRef.current && isCurrent()
    try {
      const value = await promise
      if (fresh()) apply(value)
    } catch {
      if (fresh()) dispatch({ type: 'failed', message: failure })
    }
  }

  const reset = () => {
    generationRef.current++
    queryTicketRef.current++
    dispatch({ type: 'reset', graph: result.graph })
  }
  // 이미 보이는 노드 사이에 선만 펼쳐진 경우도 처음 그래프와 다름
  const canReset =
    state.visible.size !== path.nodes.size ||
    state.edges.size !== path.edges.size ||
    state.selectedId !== null ||
    query !== null
  // 지금 그래프가 그 기록과 같을 때만 '지금 보는 결과'. 사람을 골랐거나, 답을 받은 뒤 노드가 더 펼쳐졌거나,
  // 필터가 그때와 다르면 어느 기록도 아님 (답을 받거나 기록으로 돌아가면 state의 nodes · edges · visible은
  // 기록에 남긴 그 객체 그대로라 같은지만 보고, 필터는 값으로 비교)
  const recorded = query ? state.history[query.turn - 1] : undefined
  const showingRecorded =
    state.selectedId === null &&
    recorded !== undefined &&
    sameFilters(recorded.filters, filters) &&
    recorded.graph.nodes === state.nodes &&
    recorded.graph.edges === state.edges &&
    recorded.graph.visible === state.visible
  const currentTurn = query ? (showingRecorded ? query.turn : null) : canReset ? null : 0

  return {
    nodes,
    edges,
    selectedId: selected,
    status: describeLastAction(state.last, { nodes: state.nodes, query, hidden }),
    /** 지금 강조 중인 질의 (답 목록은 필터로 숨긴 사람을 뺌) */
    query: visibleQuery,
    /** 질의 답에 든 사람 (질의 중이 아니면 null) */
    matchedIds,
    /** 화면을 맞출 때 꼭 보이게 할 노드 */
    focusIds,
    /** 질의하거나 고른 노드로 옮겨 달라고 할 때마다 바뀜 — 바뀌면 화면을 다시 맞춤 (고른 노드가 있으면 그 노드 기준) */
    fitKey: state.queryVersion + state.revealVersion,
    /** 그래프에서 노드를 누름 — 질의 강조를 끝내고, 고르고 이웃을 펼침 */
    pick: (id: string) => {
      queryTicketRef.current++
      dispatch({ type: 'pick', id })
      const name = state.nodes.get(id)?.name ?? ''
      void request(
        getNeighbors(id),
        (neighbors) => dispatch({ type: 'expanded', id, neighbors }),
        `${name}의 연결을 불러오지 못했어요.`,
      )
    },
    /** 펼치지 않고 고르기만 (아래 카드 · 결과 목록) · null이면 고른 것을 풂 */
    /** reveal: 그 노드로 화면을 옮김 (화면 밖에 있을 수 있는 질의 답 인물을 키보드로 고를 때) */
    select: (id: string | null, reveal = false) => dispatch({ type: 'select', id, reveal }),
    /** 결과에서 다시 묻기 — 보낼 수 없는 질문이면 false */
    runQuery: (question: string) => {
      const parsed = questionTextSchema.safeParse(question)
      if (!parsed.success) return false
      const ticket = ++queryTicketRef.current
      const people = result.people.map((p) => p.id).filter((id) => !hidden.has(id))
      const askedAt = new Date()
      const askedFilters = filters
      void request(
        queryGraph(parsed.data, people, [...hidden]),
        (answer) => dispatch({ type: 'queried', result: answer, askedAt, filters: askedFilters }),
        '질의 결과를 불러오지 못했어요.',
        () => ticket === queryTicketRef.current,
      )
      return true
    },
    reset,
    /** 펼치거나 고르거나 질의한 게 있을 때만 '처음으로'를 켬 */
    canReset,
    /** 답을 받은 후속 질문 (오래된 것부터) */
    history: state.history,
    /** 지금 그래프가 보여 주는 기록 (0: 처음 검색, n: n번째 후속 질문). 그 뒤 노드를 펼치거나 골랐으면 null */
    currentTurn,
    /** 질문 기록에서 고른 때의 결과로 돌아감 (0: 처음으로와 같음). 서버에 다시 묻지 않고 받아 둔 답을 씀 */
    restore: (turn: number) => {
      if (turn === 0) return reset()
      // 아직 안 온 질의 · 이웃 펼치기 응답이 되돌린 그래프에 섞이지 않게 (처음으로와 같이 그 전 요청을 모두 버림)
      generationRef.current++
      dispatch({ type: 'restore', turn })
    },
  }
}
