import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { queryGraph } from '@/api/graph'
import { graphQueries } from '@/api/query-keys'
import { getApiErrorCode, getApiErrorMessage } from '@/api/response'
import { useQuerySession } from '@/common/hooks/useQuerySession'
import { questionTextSchema } from '@/features/search'

import { relationLabel, type CardKind } from '../constants'
import type { GraphFilter, Person, SearchResult } from '../types'
import { describeLastAction, queryNotice } from '../utils/explorer-status'
import { createQueryGate } from '../utils/query-gate'
import { collapsePeople, PERSON_CLUSTER_THRESHOLD, personClusterId } from '../utils/collapse-people'
import { collapsePhases } from '../utils/collapse-phases'
import { collectScopedPeople } from '../utils/scoped-people'
import {
  applyGraphFilter,
  type PeriodRule,
  facetOptions,
  periodYears,
  sameGraphFilter,
  splitQueryPeople,
} from '../utils/graph-filter'
import {
  edgeLook,
  nodeLook,
  type CanvasEdge,
  type CanvasNode,
  type Highlight,
} from '../utils/looks'
import {
  collapsePreview,
  explorerReducer,
  initialExplorerState,
  type ExplorerState,
} from './explorer-reducer'

/**
 * 관계 그래프 탐색 상태 (graph-lab "Cytoscape + 카드"와 같은 동작)
 * - 처음엔 검색 결과 경로만 보이고, 경로 선을 강조. 같은 사업의 단계 프로젝트는 사업 하나로 묶음 (사업을 누르면 펼침)
 * - 노드를 누르면 고르고 이웃을 펼침 (서버에 이웃 질의). 펼친 건 쌓이고, 뒤로 가기로 한 단계씩 되돌림
 * - 결과에서 다시 물으면 (관계 질의) 답만 강조하고 나머지는 흐리게
 * - 처음으로: 결과 그래프만 남김
 * 필터는 상태에 넣지 않고 그릴 때만 적용 — 응답이 늦게 와도 지금 필터 기준으로 보임
 * @param filter 지금 필터. 후속 질문 기록에 같이 남기고, 기록으로 돌아가면 SearchResultView가 되돌림
 * @param hoveredId 마우스를 올린 노드 (그래프나 결과 인물 줄) — 그 노드와 이어진 것만 또렷하게
 * @param periodRule 서버 기간 결과를 쓸 때 (#268). applyGraphFilter에 그대로 넘김
 * @param saved 이 결과를 전에 보던 상태 (다른 질문 단계에 갔다 옴). 있으면 처음 그래프 대신 여기서 시작
 */
const NO_IDS: ReadonlySet<string> = new Set()

export function useGraphExplorer(
  result: SearchResult,
  filter: GraphFilter,
  hoveredId: string | null,
  periodRule?: PeriodRule,
  saved?: ExplorerState,
) {
  const queryClient = useQueryClient()
  const querySession = useQuerySession()
  const [state, dispatch] = useReducer(explorerReducer, result.graph, (graph): ExplorerState =>
    saved ? { ...saved, last: { type: 'none' } } : initialExplorerState(graph),
  )
  // 질의 · 노드 누르기 · 강조 지우기마다 늘어남 — 마지막 질의의 응답만 반영 (먼저 보낸 질의가 늦게 와도 덮지 않게)
  const queryTicketRef = useRef(0)
  // 진행 중인 이웃 조회 토큰 — 같은 노드 연타 중복을 막고, 처음으로 · 뒤로 가기 · 접기 시 해당 토큰만 지워 늦은 응답을 버림
  const pendingNeighborsRef = useRef<Map<string, symbol>>(new Map())
  // 펼치기 모드에서 더 펼칠 연결이 없거나 필터에 모두 가려졌을 때 짧게 띄우는 안내
  const [expandNotice, setExpandNotice] = useState<string | null>(null)
  const expandNoticeTimerRef = useRef(0)
  const showExpandNotice = (message: string) => {
    window.clearTimeout(expandNoticeTimerRef.current)
    setExpandNotice(message)
    expandNoticeTimerRef.current = window.setTimeout(() => setExpandNotice(null), 2400)
  }
  // 그래프에서 다시 묻기는 에이전트(LLM)를 부르는 느린 요청이라, 답이 오기 전에는 다시 보내지 않음 (서버 작업 중복 방지).
  // 그래프가 내려가면(다른 단계 탭 · 화면 이동) 진행 중 요청을 취소해서 다시 올라온 그래프가 같은 질문을 또 보내지 않게
  const [queryPending, setQueryPending] = useState(false)
  const [queryGate] = useState(() => createQueryGate(setQueryPending))
  useEffect(() => {
    const pending = pendingNeighborsRef.current
    return () => {
      queryGate.cancel()
      pending.clear()
      window.clearTimeout(expandNoticeTimerRef.current)
    }
  }, [queryGate])

  const path = useMemo(
    () => ({
      nodes: new Set(result.graph.nodes.map((n) => n.id)),
      edges: new Set(result.graph.edges.map((e) => e.id)),
    }),
    [result],
  )
  const resultIds = useMemo(() => new Set(result.people.map((p) => p.id)), [result])
  const { query } = state

  // 펼쳐 둔 그래프 (필터 전) — 필터 칩 항목은 여기서 만듦 (끈 값도 칩으로 남게)
  const expanded = useMemo(() => {
    const nodes = [...state.visible].map((id) => state.nodes.get(id)!)
    const edges = [...state.edges.values()].filter(
      (e) =>
        state.visibleEdges.has(e.id) && state.visible.has(e.source) && state.visible.has(e.target),
    )
    return { nodes, edges }
  }, [state.visible, state.visibleEdges, state.nodes, state.edges])
  const facets = useMemo(() => facetOptions(expanded.nodes, expanded.edges), [expanded])
  const years = useMemo(() => periodYears(expanded.nodes, expanded.edges), [expanded])
  const applied = useMemo(
    () => applyGraphFilter(expanded.nodes, expanded.edges, filter, resultIds, periodRule),
    [expanded, filter, resultIds, periodRule],
  )
  const { hiddenNodes, hiddenEdges, dimmed } = applied
  // 이웃 응답이 늦게 와도 그 사이 바뀐 필터 · 펼친 그래프 기준으로 판단하게 최신 값을 둠

  // 필터, 그리고 결과만 보기(질의 중이면 그 답)까지 거친 노드 · 선
  const shown = useMemo(() => {
    const only = state.pathOnly ? (query ?? path) : null
    const nodes = expanded.nodes.filter(
      (node) => !hiddenNodes.has(node.id) && (!only || only.nodes.has(node.id)),
    )
    const ids = new Set(nodes.map((node) => node.id))
    const edges = expanded.edges.filter(
      (edge) =>
        !hiddenEdges.has(edge.id) &&
        ids.has(edge.source) &&
        ids.has(edge.target) &&
        (!only || only.edges.has(edge.id)),
    )
    return { nodes, edges, ids }
  }, [expanded, hiddenNodes, hiddenEdges, state.pathOnly, query, path])
  // 이웃 응답이 늦게 와도 그 사이 바뀐 필터 · 펼친 그래프 기준으로 판단하게 최신 값을 둠
  const latestRef = useRef({ state, expanded, shown, filter, resultIds, periodRule })
  useLayoutEffect(() => {
    latestRef.current = { state, expanded, shown, filter, resultIds, periodRule }
  })
  // 필터로 끈 역할 — 역할이 여럿인 참여 선 이름에서 뺌 (선은 남은 역할로 그대로 둠)
  const offRoles = useMemo(() => new Set(filter.off.role), [filter.off.role])
  // 같은 사업의 단계 프로젝트는 사업 하나로 묶어서 그림 (사업을 누르면 펼침). 강조할 것도 묶은 id로
  const phaseCollapsed = useMemo(
    () => collapsePhases(shown.nodes, shown.edges, state.opened, (query ?? path).edges, offRoles),
    [shown, state.opened, query, path, offRoles],
  )
  const phasePath = useMemo(() => phaseCollapsed.remap(path), [phaseCollapsed, path])
  const phaseQuery = useMemo(() => query && phaseCollapsed.remap(query), [phaseCollapsed, query])

  // 인원이 많으면(기본 15명 초과) 같은 프로젝트·사업·기술에 단독으로 속한 사람들을 '+N' 카드로 묶음
  const shownPersonCount = useMemo(
    () => phaseCollapsed.nodes.filter((node) => node.kind === 'person').length,
    [phaseCollapsed.nodes],
  )
  const clusteringEnabled = shownPersonCount > PERSON_CLUSTER_THRESHOLD

  const selectedPersonId =
    state.selectedId && state.nodes.get(state.selectedId)?.kind === 'person'
      ? state.selectedId
      : null

  // 단계 프로젝트가 사업 하나로 접히기 전에 복수 프로젝트 참여자를 미리 판별해 묶음에 들어가지 않게 함
  const keepSeparate = useMemo(() => {
    if (!clusteringEnabled) return NO_IDS
    const projectsByPerson = new Map<string, Set<string>>()
    for (const edge of shown.edges) {
      if (edge.type !== 'PARTICIPATED_IN') continue
      const projects = projectsByPerson.get(edge.source) ?? new Set<string>()
      projects.add(edge.target)
      projectsByPerson.set(edge.source, projects)
    }
    return new Set(
      [...projectsByPerson].filter(([, projects]) => projects.size > 1).map(([id]) => id),
    )
  }, [clusteringEnabled, shown.edges])

  const collapsed = useMemo(
    () =>
      collapsePeople(phaseCollapsed.nodes, phaseCollapsed.edges, {
        openClusters: state.openClusters,
        evidence: (phaseQuery ?? phasePath).edges,
        enabled: clusteringEnabled,
        selectedPersonId,
        keepSeparate,
        offRoles,
      }),
    [
      phaseCollapsed,
      state.openClusters,
      phaseQuery,
      phasePath,
      clusteringEnabled,
      selectedPersonId,
      keepSeparate,
      offRoles,
    ],
  )
  const drawnIds = useMemo(() => new Set(collapsed.nodes.map((node) => node.id)), [collapsed])
  const drawnPath = useMemo(() => collapsed.remap(phasePath), [collapsed, phasePath])
  const drawnQuery = useMemo(
    () => phaseQuery && collapsed.remap(phaseQuery),
    [collapsed, phaseQuery],
  )

  // 필터 · 결과만 보기 · 묶기로 안 보이는 노드를 골라 둔 상태였다면 고른 것도 풂
  const selected = state.selectedId && drawnIds.has(state.selectedId) ? state.selectedId : null
  // 목록에서 묶여 있는 사람에 마우스를 올리면 그 사람이 속한 묶음 카드를 강조
  const mappedHover = hoveredId
    ? (collapsed
        .remap({ nodes: new Set([hoveredId]), edges: new Set() })
        .nodes.values()
        .next().value ?? hoveredId)
    : null
  const hovered = mappedHover && drawnIds.has(mappedHover) ? mappedHover : null
  /** 그 노드와 바로 이어진 노드 (그 노드 포함) */
  const nearOf = useMemo(
    () => (id: string) => {
      const ids = new Set([id])
      for (const edge of collapsed.edges) {
        if (edge.source === id) ids.add(edge.target)
        if (edge.target === id) ids.add(edge.source)
      }
      return ids
    },
    [collapsed],
  )
  // 고른 노드와 이웃 — 화면은 이걸 가운데로
  const near = useMemo(() => (selected ? nearOf(selected) : null), [selected, nearOf])
  // 마우스를 올린 노드가 있으면 그 노드, 없으면 고른 노드와 이어진 것만 또렷하게
  const highlight = useMemo<Highlight>(() => {
    const focus = hovered ?? selected
    return {
      selected,
      focus,
      near: hovered ? nearOf(hovered) : near,
      query: drawnQuery,
      path: drawnPath,
      showPath: state.pathOnly,
    }
  }, [hovered, selected, near, nearOf, drawnQuery, drawnPath, state.pathOnly])

  const nodes = useMemo<CanvasNode[]>(
    () =>
      collapsed.nodes.map((node) => {
        const cluster = collapsed.clusters.get(node.id)
        // 묶음 카드는 사람 카드 모양 (테두리는 묶음 색이 덮어서 결과 인물 여부로 나누지 않음)
        const card: CardKind =
          !cluster && node.kind === 'person' && resultIds.has(node.id) ? 'result' : node.kind
        // 필터로 결과 인물과 끊긴 노드는 흐리게 (고른 노드는 그대로)
        const look = nodeLook(node, highlight)
        // 마우스를 올리거나 고른 노드와 이어진 것은 필터로 끊겼어도 또렷하게 (화면에 남은 연결이니까)
        // 결과만 보기는 이미 남길 것만 골랐으니 결과 인물과 끊겼다고 흐리지 않음.
        // 단 결과 인물(묶음 포함)은 필터로 빠지면 명수에서도 빠지니 결과만 보기에서도 흐리게 (화면과 숫자를 맞춤)
        // 묶음 카드는 구성원이 모두 흐림 대상일 때만 흐림 (묶음 id는 흐림 집합에 없음)
        const filteredOut = cluster
          ? cluster.memberIds.every((id) => dimmed.has(id))
          : dimmed.has(node.id)
        const resultCard = cluster
          ? cluster.memberIds.every((id) => resultIds.has(id))
          : card === 'result'
        const dimByFilter =
          filteredOut && (!highlight.showPath || resultCard) && !highlight.near?.has(node.id)
        return {
          ...node,
          card,
          look: dimByFilter && look !== 'sel' ? 'dim' : look,
          cluster,
        }
      }),
    [collapsed, dimmed, highlight, resultIds],
  )

  const edges = useMemo<CanvasEdge[]>(
    () =>
      collapsed.edges.map((edge) => {
        const look = edgeLook(edge, highlight)
        const focused = look === 'near' || look === 'near-path'
        const dimByFilter =
          !highlight.showPath && (dimmed.has(edge.source) || dimmed.has(edge.target))
        return {
          ...edge,
          label:
            collapsed.labels.get(edge.id) ??
            phaseCollapsed.labels.get(edge.id) ??
            relationLabel(edge, offRoles),
          look: dimByFilter && !focused ? 'dim' : look,
        }
      }),
    [collapsed, phaseCollapsed.labels, dimmed, highlight, offRoles],
  )

  const visibleQuery = useMemo(
    () =>
      query && {
        question: query.question,
        scope: query.scope,
        notes: query.notes,
        items: query.items,
      },
    [query],
  )
  // 질의 답에 든 사람 — 아래 카드 줄에서 나머지를 흐리게
  const matchedIds = useMemo(
    () => (visibleQuery ? new Set(visibleQuery.items.map((item) => item.id)) : null),
    [visibleQuery],
  )
  // 프로젝트·사업·기술·고객사·묶음 카드를 골랐을 때 오른쪽 결과 인물 패널을 그 관련 인원으로 좁힘 (개별 사람 선택 시엔 전체 목록 유지)
  // id는 탭 전환 비교용 — 펼친 묶음과 같은 허브 전체는 이름이 같아서 묶음 id · 허브 id로 구분
  const selectedScope = useMemo<{
    id: string
    label: string
    personIds: ReadonlySet<string>
    otherParticipants: Person[]
  } | null>(() => {
    // '+N'을 누르면 selected는 허브 id라서 묶음 id로 고를 일은 없음
    if (!selected) return null
    const node = state.nodes.get(selected)
    if (!node || node.kind === 'person') return null
    // 지금 이 카드에 선이 이어진 인원과 해당 범위에서의 역할 (역할 필터로 선이 끊긴 사람은 빠짐).
    // 단계를 사업으로 접기 전 그래프로 셈 — 접힌 뒤엔 단계별 고객사 선이 사업으로 옮겨져 다른 고객사 인원이 섞임
    const rolesByPerson = collectScopedPeople(node, shown.nodes, shown.edges)
    // '+N' 묶음 카드를 눌러 펼친 상태면 해당 묶음 구성원만 포함 (같은 허브의 교차 참여자 제외)
    const isCluster = state.selectedCluster?.hubId === selected
    const personIds = isCluster
      ? new Set(state.selectedCluster!.memberIds.filter((id) => rolesByPerson.has(id)))
      : new Set(rolesByPerson.keys())

    // 검색 결과(result.people)에는 없지만 이 대상에 연결된 다른 참여자도 오른쪽 목록에 함께 표시
    const listedIds = new Set(result.people.map((person) => person.id))
    const otherParticipants: Person[] = []
    for (const candidate of shown.nodes) {
      if (candidate.kind !== 'person') continue
      if (!personIds.has(candidate.id) || listedIds.has(candidate.id)) continue
      const roles = [...(rolesByPerson.get(candidate.id) ?? [])].filter(
        (role) => !offRoles.has(role),
      )
      otherParticipants.push({
        id: candidate.id,
        name: candidate.name,
        years: candidate.attrs.careerYears,
        roles,
        phases: '',
        skills: candidate.attrs.topSkills.map((skill) => skill.name),
        projectCount: candidate.attrs.projectCount,
        colleagueCount: candidate.attrs.colleagueCount,
      })
    }
    otherParticipants.sort((a, b) => a.name.localeCompare(b.name, 'ko'))

    return {
      id: isCluster ? personClusterId(selected) : node.id,
      label: isCluster ? state.selectedCluster!.hubName : node.name,
      personIds,
      otherParticipants,
    }
  }, [selected, state.selectedCluster, state.nodes, shown, result.people, offRoles])
  // 화면을 맞출 때 꼭 보이게 할 것 — 고른 노드와 이웃, 질의 답, 아니면 결과 인물(또는 묶인 카드) 전부
  const focusIds = useMemo(() => {
    if (near) return [...near]
    if (visibleQuery) return [...(drawnQuery?.nodes ?? [])]
    return [
      ...new Set(
        result.people.map(
          (p) =>
            collapsed
              .remap({ nodes: new Set([p.id]), edges: new Set() })
              .nodes.values()
              .next().value ?? p.id,
        ),
      ),
    ]
  }, [near, visibleQuery, drawnQuery, result, collapsed])

  /** isCurrent가 false가 되면(처음으로 · 뒤로 가기 · 취소 등) 늦게 온 응답을 버림 */
  const request = async <T>(
    promise: Promise<T>,
    apply: (value: T) => void,
    failure: string | ((error: unknown) => string),
    isCurrent: () => boolean,
  ) => {
    try {
      const value = await promise
      if (isCurrent()) apply(value)
    } catch (error) {
      if (isCurrent()) {
        const message = typeof failure === 'function' ? failure(error) : failure
        dispatch({ type: 'failed', message })
      }
    }
  }

  const reset = () => {
    queryTicketRef.current++
    // 답을 버리는 지점에서는 기다리던 다시 묻기도 취소 — 안 하면 버린 답이 올 때까지 새 질문이 조용히 막힘
    queryGate.cancel()
    pendingNeighborsRef.current.clear()
    setExpandNotice(null)
    dispatch({ type: 'reset', graph: result.graph })
  }
  // 이미 보이는 노드 사이에 선만 펼쳐진 경우도 처음 그래프와 다름
  const canReset =
    state.visible.size !== path.nodes.size ||
    state.visibleEdges.size !== path.edges.size ||
    state.selectedId !== null ||
    query !== null ||
    // 사업을 열어 단계 프로젝트를 펼친 것 · 사람 묶음을 펼친 것도 처음 그래프와 다름
    state.opened.size > 0 ||
    state.openClusters.size > 0
  // 지금 그래프가 그 기록과 같을 때만 '지금 보는 결과'. 사람을 골랐거나, 답을 받은 뒤 노드가 더 펼쳐졌거나,
  // 필터가 그때와 다르면 어느 기록도 아님 (답을 받거나 기록으로 돌아가면 state의 nodes · edges · visible은
  // 기록에 남긴 그 객체 그대로라 같은지만 보고, 필터는 값으로 비교)
  const recorded = query ? state.history[query.turn - 1] : undefined
  const showingRecorded =
    state.selectedId === null &&
    recorded !== undefined &&
    sameGraphFilter(recorded.filter, filter) &&
    recorded.graph.nodes === state.nodes &&
    recorded.graph.edges === state.edges &&
    recorded.graph.visible === state.visible &&
    recorded.graph.visibleEdges === state.visibleEdges &&
    recorded.graph.opened === state.opened &&
    recorded.graph.openClusters === state.openClusters
  const currentTurn = query ? (showingRecorded ? query.turn : null) : canReset ? null : 0
  // 결과만 보기는 필터로 결과 인물과 끊긴 답도 흐리지 않고 그려서, 안내 · 상태 문구에서도 가려진 걸로 안 셈.
  // 고른 노드와 이웃도 카드는 또렷하게 그리니 빼고 셈 (마우스를 올린 노드는 잠깐이라 안내가 깜빡이지 않게 그대로)
  const filterDimmed = useMemo(
    () =>
      state.pathOnly ? NO_IDS : near ? new Set([...dimmed].filter((id) => !near.has(id))) : dimmed,
    [state.pathOnly, near, dimmed],
  )

  // 지금 그래프에 들어온 결과 인물 — 요약(people)이 비고 검색 행에만 있는 사람도 포함
  const graphResultIds = useMemo(
    () =>
      [...new Set([...resultIds, ...(result.resultPersonIds ?? [])])].filter(
        (id) => state.visible.has(id) && state.nodes.get(id)?.kind === 'person',
      ),
    [resultIds, result.resultPersonIds, state.visible, state.nodes],
  )

  return {
    /** 탐색 상태 전체 — 다른 단계에 갔다 와도 이어 보게 보관하는 용 (saved로 다시 넘김) */
    state,
    nodes,
    edges,
    /**
     * 필터에 걸린 노드 — 숨겼거나(hidden) 선이 다 끊겨 흐려진(dimmed) 것. 결과 인물은 흐리게 남으니 둘 다 '없는 사람'으로 셈.
     * 결과만 보기 · 노드 고르기와 상관없이 필터 결과 그대로 (결과만 보기에서도 이 결과 인물 카드는 흐리게 그림)
     */
    filteredOut: applied,
    /** 필터 칩 항목 — 지금 펼쳐 둔 그래프에 있는 역할 · 기술 · 프로젝트 · 사업 · 고객사 */
    facets,
    /** 기간 필터 드롭다운에 쓸 연도 목록 (최신 순) */
    periodYears: years,
    selectedId: selected,
    /** 마우스를 올린 사람이 그래프에 그려진 자리 (묶여 있으면 그 묶음 카드) — 말풍선 위치 */
    hoveredNodeId: hovered,
    status: describeLastAction(state.last, {
      nodes: state.nodes,
      query,
      hidden: hiddenNodes,
      dimmed: filterDimmed,
    }),
    /** 마지막 그래프 요청 실패 문구 (세션 만료 등 화면에도 표시할 오류) */
    failedMessage: state.last.type === 'failed' ? state.last.message : null,
    /** 후속 질문 답이 없거나(empty) 필터로 전부 가려짐(filtered) · 결과 인물이 전부 가려짐(results-filtered) — 그래프 위에 짧게 알림 */
    queryNotice: queryNotice(
      query,
      // 질의 없을 땐 실제 필터 결과로 — 흐린 사람을 고르거나 결과만 보기를 켜도 필터에 가려진 건 그대로라 안내를 유지
      { hidden: hiddenNodes, dimmed: query ? filterDimmed : dimmed },
      graphResultIds,
    ),
    /** 펼치기 모드에서 더 펼칠 연결이 없을 때 짧게 띄우는 안내 */
    expandNotice,
    /** 지금 강조 중인 질의 */
    query: visibleQuery,
    /** 그래프에서 다시 묻기 답을 기다리는 중 (보내기 버튼 진행 표시 · 중복 제출 막기) */
    queryPending,
    /** 질의 답에 든 사람 (질의 중이 아니면 null) */
    matchedIds,
    /** 프로젝트·기술·고객사·묶음 선택 시 오른쪽 결과 인물 패널 범위 (개별 사람 선택 시 null) */
    selectedScope,
    /** 화면을 맞출 때 꼭 보이게 할 노드 */
    focusIds,
    /** 질의하거나 고른 노드로 옮겨 달라고 할 때마다 바뀜 — 바뀌면 화면을 다시 맞춤 (고른 노드가 있으면 그 노드 기준) */
    fitKey: state.queryVersion + state.revealVersion,
    /** '처음으로'를 누를 때마다 바뀜 — 2.5D의 층 집중 보기 해제용 */
    resetKey: state.resetVersion,
    /** 그래프에서 노드를 누름 — 묶음 카드는 바로 열고, 일반 노드는 expand=true(펼치기 모드)일 때만 이웃 펼침 */
    tap: (id: string, options?: { expand?: boolean }) => {
      const cluster = collapsed.clusters.get(id)
      if (cluster) {
        dispatch({
          type: 'openCluster',
          cluster: {
            hubId: cluster.hubId,
            hubName: cluster.hubName,
            memberIds: cluster.memberIds,
          },
          filter,
        })
        return
      }
      if (!options?.expand) {
        dispatch({ type: 'select', id, clearQuery: true })
        return
      }
      queryTicketRef.current++
      queryGate.cancel()
      // 접혀 있는 사업 단계가 지금 화면에 있는지 — 응답 뒤 한 번에 열어 화면 맞춤도 한 번만 (누를 때 열면 배치 · 응답에서 두 번 맞춤)
      // 기다리는 동안 기간 등 필터가 바뀔 수 있어 응답 시점의 최신 값으로 판단
      const hasLocalPhases = () => {
        const latest = latestRef.current
        return (
          latest.state.nodes.get(id)?.kind === 'program' &&
          !latest.state.opened.has(id) &&
          latest.shown.edges.some((edge) => edge.type === 'IN_PROGRAM' && edge.target === id)
        )
      }
      dispatch({ type: 'select', id, clearQuery: true })
      const pending = pendingNeighborsRef.current
      if (pending.has(id)) return
      const token = Symbol()
      pending.set(id, token)
      const isCurrent = () => pending.get(id) === token
      const name = state.nodes.get(id)?.name ?? ''
      // 새 이웃으로 펼쳤는지 — 아니면(새 연결 없음 · 필터에 가려짐 · 실패) 로컬 사업 단계만 엶
      let expandedSent = false
      void request(
        queryClient.fetchQuery(graphQueries.neighbors(querySession, id)),
        (neighbors) => {
          const latest = latestRef.current
          const opensLocalPhases = hasLocalPhases()
          const newNodes = neighbors.nodes.filter((n) => !latest.state.visible.has(n.id))
          const newEdges = neighbors.edges.filter((e) => !latest.state.visibleEdges.has(e.id))
          if (newNodes.length === 0 && newEdges.length === 0) {
            // 다른 노드에서 이미 펼쳐 둔 선이 이 노드에도 이어지면 이 노드의 펼침으로도 기록
            // (안 하면 먼저 펼친 쪽을 접을 때 이쪽에서도 펼친 선까지 사라짐). 이미 이 노드에 기록한 선은 다시 넣지 않음
            const owned = new Set(latest.state.expansions.get(id)?.edgeIds ?? [])
            // 필터 · 결과만 보기에 가려진 선은 빼고 지금 화면에 그려진 선만 (가려진 선까지 기록하면 필터를 풀고 접어도 남음)
            const shownEdgeIds = new Set(latest.shown.edges.map((edge) => edge.id))
            const sharedEdges = neighbors.edges.filter(
              (edge) =>
                shownEdgeIds.has(edge.id) &&
                !latest.state.seedEdgeIds.has(edge.id) &&
                !owned.has(edge.id),
            )
            if (sharedEdges.length > 0) {
              const endpoints = new Set(sharedEdges.flatMap((e) => [e.source, e.target]))
              dispatch({
                type: 'expanded',
                id,
                neighbors: {
                  ...neighbors,
                  nodes: neighbors.nodes.filter((n) => endpoints.has(n.id)),
                  edges: sharedEdges,
                },
                // 화면이 그대로면 뒤로 가기 단계를 남기지 않음 (눌러도 아무 변화 없는 단계가 생김). 사업 단계가 열릴 때만 남김
                snapshotFilter: opensLocalPhases ? latest.filter : undefined,
              })
              expandedSent = true
            }
            if (!opensLocalPhases) showExpandNotice('더 펼칠 연결이 없어요')
            return
          }
          // 결과만 보기에서는 근거 밖 이웃이 화면에 나오지 않으므로 펼치지 않고 안내만 표시
          if (latest.state.pathOnly) {
            if (!opensLocalPhases) showExpandNotice('결과만 보기에서는 펼칠 새 연결이 없어요')
            return
          }
          // 현재 필터(기간 · 역할 등)에 전부 가려져 화면에 하나도 안 나올 연결이면 펼치지 않고 안내만 표시
          const mergedNodes = [...latest.expanded.nodes, ...newNodes]
          const mergedEdges = [...latest.expanded.edges, ...newEdges]
          const previewFilter = applyGraphFilter(
            mergedNodes,
            mergedEdges,
            latest.filter,
            latest.resultIds,
            latest.periodRule,
          )
          const hasVisibleNew =
            newNodes.some((n) => !previewFilter.hiddenNodes.has(n.id)) ||
            newEdges.some(
              (e) =>
                !previewFilter.hiddenEdges.has(e.id) &&
                !previewFilter.hiddenNodes.has(e.source) &&
                !previewFilter.hiddenNodes.has(e.target),
            )
          if (!hasVisibleNew) {
            if (!opensLocalPhases) showExpandNotice('현재 필터에 맞는 새 연결이 없어요')
            return
          }
          // 응답이 늦게 와도 그 사이 고른 다른 노드 · 후속 질문 강조를 되돌리지 않게 선택은 건드리지 않고 이력만 남김
          // (사업이면 expanded가 단계도 함께 엶)
          dispatch({ type: 'expanded', id, neighbors, snapshotFilter: latest.filter })
          expandedSent = true
        },
        `${name}의 연결을 불러오지 못했어요.`,
        isCurrent,
      ).finally(() => {
        if (!isCurrent()) return
        pending.delete(id)
        const latest = latestRef.current
        if (!expandedSent && latest.state.selectedId === id && hasLocalPhases()) {
          dispatch({ type: 'pick', id, filter: latest.filter })
        }
      })
    },
    /** 펼치지 않고 고르기만 (아래 카드 · 결과 목록) · null이면 고른 것을 풂. 묶인 사람이면 그 묶음을 함께 엶 */
    /** reveal: 그 노드로 화면을 옮김 (화면 밖에 있을 수 있는 질의 답 인물을 키보드로 고를 때) */
    select: (id: string | null, reveal = false) => {
      const openClusterHub = id ? collapsed.hubOfPerson.get(id) : undefined
      dispatch({ type: 'select', id, reveal, openClusterHub, filter })
    },
    /** 결과에서 다시 묻기 — 보낼 수 없는 질문이면 false */
    runQuery: (question: string) => {
      const parsed = questionTextSchema.safeParse(question)
      if (!parsed.success) return false
      const controller = queryGate.start()
      if (!controller) return false
      const ticket = ++queryTicketRef.current
      // 목록에 보이는 결과 인물 전체(그래프 카드 + 검색 행)에서 필터로 숨기거나 흐려진 사람은 빼고 excluded로
      const allPeople = [
        ...new Set([...result.people.map((p) => p.id), ...(result.resultPersonIds ?? [])]),
      ]
      const { visible, excluded } = splitQueryPeople(allPeople, hiddenNodes, dimmed)
      const askedAt = new Date()
      const askedFilter = filter
      void request(
        queryGraph(result.sessionId, parsed.data, visible, excluded, controller.signal),
        (answer) => dispatch({ type: 'queried', result: answer, askedAt, filter: askedFilter }),
        (error) =>
          getApiErrorCode(error) === 'SEARCH4041'
            ? '검색 세션이 만료됐어요. 새로 검색해 주세요.'
            : (getApiErrorMessage(error) ?? '질의 결과를 불러오지 못했어요.'),
        () => ticket === queryTicketRef.current && !controller.signal.aborted,
      ).finally(() => queryGate.finish(controller))
      return true
    },
    reset,
    /** 검색 근거(질의 중이면 그 답)만 보기 */
    pathOnly: state.pathOnly,
    setPathOnly: (on: boolean) => dispatch({ type: 'pathOnly', on }),
    /** 펼치거나 고르거나 질의한 게 있을 때만 '처음으로'를 켬 */
    canReset,
    /** 답을 받은 후속 질문 (오래된 것부터) */
    history: state.history,
    /** 지금 그래프가 보여 주는 기록 (0: 처음 검색, n: n번째 후속 질문). 그 뒤 노드를 펼치거나 골랐으면 null */
    currentTurn,
    /** 직전 펼치기 · 질의 전으로 되돌림 */
    /** 되돌릴 때 필터도 그때 것으로 — 돌려준 필터를 SearchResultView가 적용 (없으면 되돌릴 단계 없음) */
    back: () => {
      const previous = state.back.at(-1)
      // 아직 안 온 이웃 · 질의 응답이 되돌린 그래프에 다시 펼쳐지지 않게
      queryTicketRef.current++
      queryGate.cancel()
      pendingNeighborsRef.current.clear()
      setExpandNotice(null)
      dispatch({ type: 'back' })
      return previous?.filter ?? null
    },
    /** 되돌릴 단계가 있는지 */
    canGoBack: state.back.length > 0,
    /** 고른 노드에서 펼친 것을 접음 — 접는 노드와 함께 사라지는 노드의 진행 중 이웃 조회만 버림 */
    collapse: () => {
      const id = state.selectedId
      if (!id) return
      const { removedNodes } = collapsePreview(state, id)
      const pending = pendingNeighborsRef.current
      pending.delete(id)
      for (const removedId of removedNodes) pending.delete(removedId)
      setExpandNotice(null)
      // 연 사업을 접을 때는 초기 결과에 남아 있는 단계 프로젝트의 늦은 응답이 사업을 다시 열지 않게 취소
      // (IN_PROGRAM 선이 아직 들어오기 전일 수도 있어 프로젝트의 attrs.program도 함께 확인)
      if (state.opened.has(id)) {
        for (const edge of state.edges.values()) {
          if (edge.type === 'IN_PROGRAM' && edge.target === id) pending.delete(edge.source)
        }
        for (const projectId of [...pending.keys()]) {
          const node = state.nodes.get(projectId)
          if (node?.kind === 'project' && node.attrs.program?.id === id) {
            pending.delete(projectId)
          }
        }
      }
      dispatch({ type: 'collapse', id, filter })
    },
    /** 고른 노드에서 펼쳐 둔 것 중 화면에 그려진 게 있는지 */
    // 그려진 카드 · '+N' 묶음 안에 든 인물 · 선이 하나라도 사라질 때만 (필터로 숨긴 것만 펼쳤으면 안 띄움)
    // 연 사업 · 연 사람 묶음도 접을 수 있음
    canCollapse: (() => {
      if (selected === null) return false
      const hasVisiblePhases =
        state.opened.has(selected) &&
        shown.edges.some((edge) => edge.type === 'IN_PROGRAM' && edge.target === selected)
      if (hasVisiblePhases || state.openClusters.has(selected)) return true
      // 같은 선 · 노드를 양쪽에서 펼친 경우에도 첫 접기에서 펼치기 기록을 비울 수 있어야 함
      const expansion = state.expansions.get(selected)
      if (!expansion) return false
      const hasShownNode = expansion.nodeIds.some(
        (id) => shown.ids.has(id) && !state.seedNodeIds.has(id),
      )
      const expandedEdges = new Set(expansion.edgeIds)
      const hasShownEdge = shown.edges.some(
        (edge) => expandedEdges.has(edge.id) && !state.seedEdgeIds.has(edge.id),
      )
      if (hasShownNode || hasShownEdge) return true
      const { removedNodes, removedEdges } = collapsePreview(state, selected)
      if ([...removedNodes].some((id) => drawnIds.has(id))) return true
      if (
        [...collapsed.clusters.values()].some(({ memberIds }) =>
          memberIds.some((id) => removedNodes.has(id)),
        )
      ) {
        return true
      }
      if (removedEdges.size === 0) return false
      const drawnEdgeIds = new Set(collapsed.edges.map((edge) => edge.id))
      const remappedEdges = collapsed.remap(
        phaseCollapsed.remap({ nodes: new Set(), edges: removedEdges }),
      ).edges
      return [...remappedEdges].some((id) => drawnEdgeIds.has(id))
    })(),
    /** 질문 기록에서 고른 때의 결과로 돌아감 (0: 처음으로와 같음). 서버에 다시 묻지 않고 받아 둔 답을 씀 */
    restore: (turn: number) => {
      if (turn === 0) return reset()
      // 아직 안 온 질의 · 이웃 펼치기 응답이 되돌린 그래프에 섞이지 않게 (처음으로와 같이 그 전 요청을 모두 버림)
      queryGate.cancel()
      pendingNeighborsRef.current.clear()
      setExpandNotice(null)
      dispatch({ type: 'restore', turn, filter })
    },
  }
}
