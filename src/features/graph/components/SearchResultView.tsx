import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useLayoutStore } from '@/common/stores/layout-store'

import { CRITERIA_SUMMARY } from '../constants'
import type { ExplorerState } from '../hooks/explorer-reducer'
import { useCompareSelection, type CompareSelection } from '../hooks/useCompareSelection'
import { useGraphExplorer } from '../hooks/useGraphExplorer'
import { useHoveredNode } from '../hooks/useHoveredNode'
import { usePeriodResults, type PeriodSource } from '../hooks/usePeriodResults'
import { useResultFilters } from '../hooks/useResultFilters'
import type { GraphFilter, PeriodFilter, PeriodResult, SearchResult } from '../types'
import {
  DEFAULT_PERIOD_UNAVAILABLE_NOTICE,
  DEFAULT_PERIOD_YEARS,
  hasPeriodFilter,
  PERIOD_UNAVAILABLE_NOTICE,
  periodModeOf,
  recentPeriod,
  shownResultPeople,
  type PeriodRule,
} from '../utils/graph-filter'
import { inPeriodOrder } from '../utils/period-people'
import { summarizeAnswer, summarizePeople } from '../utils/query-history'
import ResultGraphCanvas from './canvas/ResultGraphCanvas'
import ComparePeopleDialog from './compare/ComparePeopleDialog'
import PersonDetailModal from './detail/PersonDetailModal'
import FilterContent from './filter/FilterContent'
import GraphPanel, { type GraphChrome } from './panel/GraphPanel'
import GraphBackButton from './panel/GraphBackButton'
import GraphExpandToggle from './panel/GraphExpandToggle'
import GraphResetButton from './panel/GraphResetButton'
import GraphToolbar from './panel/GraphToolbar'
import ResultHeader from './panel/ResultHeader'
import PeoplePanel, { type ResultButtons } from './people/PeoplePanel'
import type { FollowUpHistory } from './query/FollowUpInput'
import type { HistoryEntry } from './query/QueryHistory'
import QueryMatchPicker from './query/QueryMatchPicker'
import PanelOpenButton from './side/PanelOpenButton'
import ResultSidePanel, { RESULT_SIDE_PANEL_ID, type SideTab } from './side/ResultSidePanel'

/** 한 질문 단계를 보던 모습 — 다른 단계에 갔다 와도 펼친 그래프 · 필터가 그대로 있게 보관 */
export interface GraphView {
  /** 기간을 직접 골라 서버가 다시 만든 결과를 보던 것인지. 세션 id는 기록을 다시 열 때마다 바뀌어서 비교에 못 씀 */
  reopened: boolean
  /** 보던 질문. 다른 탭에서 이어 물으면 같은 단계 번호가 다른 질문일 수 있음 */
  question: string
  /** 보던 결과 그래프 (resultKeyOf). 다시 받은 결과가 달라졌으면 옛 그래프를 이어 보지 않음 */
  resultKey: string
  explorer: ExplorerState
  filter: GraphFilter
}

/** 결과 그래프가 같은지 비교하는 값 — 노드 · 선 id를 순서와 상관없이 이음 */
const resultKeyOf = ({ graph }: SearchResult) =>
  [...graph.nodes, ...graph.edges]
    .map(({ id }) => id)
    .sort()
    .join('|')

interface SearchResultViewProps {
  /** 물어본 질문 (머리 제목) */
  question: string
  /** 처음 물어본 시각 (질문 기록 첫 줄). 예전 검색을 다시 열어도 그때 시각 */
  askedAt: string
  result: SearchResult
  /** LiveSearchResultView 안에 포함될 때 바깥 여백 중복 제거 · 검색 notes는 바깥에서 표시 */
  embedded?: boolean
  /**
   * 그래프 안 검색창 질문을 받는 곳. 주면 검색 이어 묻기로 보내 질문 기록에 꼬리 질문으로 남김 (답은 새 단계 탭)
   * 안 주면 예전처럼 결과 그래프 위 관계 질의(/graph/query, 기록에 안 남음)
   */
  onAsk?: (question: string) => boolean
  asking?: boolean
  /**
   * 질문 기록 상자를 검색 단계(처음 질문 + 꼬리 질문)로 채움. onAsk와 같이 줌 (그래프 안 질문이 새 단계로 쌓임)
   * 안 주면 처음 검색 + 그래프 관계 질의 기록
   */
  turnHistory?: {
    entries: {
      question: string
      summary: string
      empty: boolean
      askedAt: string | null
      unavailable?: boolean
      depth?: number
      branchedFrom?: string | null
    }[]
    current: number
    /** 이어 물은 앞 질문의 줄. 없으면 null */
    previous: number | null
    onPick: (index: number) => void
  }
  /** 있으면 그래프 검색창을 막고 이 안내를 보임 */
  askDisabledHint?: string
  /** 직접 고른 기간을 다시 열 질문 기록 단계 (#268). 없으면 직접 고른 기간은 화면에서 거름 */
  periodSource?: PeriodSource
  /** 직접 고른 기간으로 다시 연 결과의 새 세션 (이어 묻기에 씀). 프리셋으로 돌아가면 null */
  onSessionChange?: (sessionId: string | null) => void
  /** 처음 기간 — 이 단계에서 전에 고른 기간이나 이어 물은 앞 단계 기간 (#281) */
  initialPeriod?: PeriodFilter
  /** 고른 기간이 바뀔 때 (단계별로 기억해서 이어 물을 때 넘김) */
  onPeriodChange?: (period: PeriodFilter) => void
  /** 이 단계를 전에 보던 모습. 있으면 거기서 이어 봄 */
  savedView?: GraphView
  /** 보는 모습이 바뀔 때 */
  onViewChange?: (view: GraphView) => void
  /** 이전 단계로 옮기면서 누르던 버튼이 사라졌으면 포커스를 제목으로 */
  focusTitle?: boolean
  /** 정렬 기준 · 조건 더하기 · 풀기 버튼. 없으면(그래프 안에서 다시 묻기만 하는 화면) 안 보임 */
  buttons?: ResultButtons
  /** 비교에 담은 사람. 질문 단계를 옮겨도 남게 바깥에서 줌. 안 주면 이 화면에서만 담음 */
  compared?: CompareSelection
}

/** 기간 필터 섹션에 보일 상태 */
export interface PeriodStatus {
  /** 기간 필터를 못 쓰는 결과의 안내. 있으면 기간을 고르는 칸 대신 이것만 */
  unavailable?: string
  /** 직접 고른 기간 결과를 기다리는 중 */
  loading: boolean
  /** 고른 기간을 못 보여 준 이유 */
  notice?: string
  /** 서버 기간 결과를 쓰는지 — 직접 고른 연도는 시작, 끝을 다 골랐을 때만 적용 */
  server: boolean
}

/**
 * 기간 필터 상태와 서버 기간 결과를 들고, 그 결과로 그래프 화면을 그림 (#268)
 * 직접 고른 기간으로 결과가 바뀌면 그래프 탐색 상태를 새로 시작하고 (key), 필터는 그대로 둠
 */
export default function SearchResultView(props: SearchResultViewProps) {
  const { result, periodSource, onSessionChange, initialPeriod, onPeriodChange } = props
  // 이어 볼 모습은 처음 들어올 때 한 번만 씀. 그 뒤에 필터를 바꿔 결과가 바뀌면 새 그래프로 시작
  const [savedView, setSavedView] = useState(() =>
    props.savedView?.question === props.question ? props.savedView : undefined,
  )
  const filters = useResultFilters(
    result.condition.period,
    periodModeOf(result),
    initialPeriod,
    savedView?.filter,
  )
  const { filter, setFilter } = filters
  const ownCompared = useCompareSelection()
  const period = usePeriodResults(result, filter.period, periodSource)
  const [notice, setNotice] = useState<string>()

  // 기간을 넣을 수 없는 기록이면 안내하고 기본 프리셋으로 되돌림 (실패가 바뀔 때 한 번만, 렌더 중에 맞춤)
  const { unavailable, failed, sessionId } = period
  const failure = unavailable ? 'unavailable' : failed ? 'failed' : null
  const [seenFailure, setSeenFailure] = useState<string | null>(null)
  if (failure !== seenFailure) {
    setSeenFailure(failure)
    if (failure === 'unavailable') {
      setNotice('이 결과는 고른 기간으로 다시 볼 수 없어요. 최근 5년으로 돌아갔어요.')
      setFilter((prev) => ({ ...prev, period: recentPeriod(DEFAULT_PERIOD_YEARS) }))
    } else if (failure === 'failed') {
      setNotice('고른 기간 결과를 불러오지 못해 화면에 있는 결과에서 걸렀어요.')
    }
  }

  useEffect(() => {
    onSessionChange?.(sessionId)
  }, [onSessionChange, sessionId])

  useEffect(() => {
    onPeriodChange?.(filter.period)
  }, [onPeriodChange, filter.period])

  const status: PeriodStatus = {
    unavailable:
      period.mode === 'off'
        ? (PERIOD_UNAVAILABLE_NOTICE[result.periodUnavailable ?? ''] ??
          DEFAULT_PERIOD_UNAVAILABLE_NOTICE)
        : undefined,
    loading: period.loading,
    notice,
    server: period.mode === 'server',
  }

  const reopened = period.shown !== result
  const resultKey = useMemo(() => resultKeyOf(period.shown), [period.shown])
  // 고른 기간 결과를 다시 받는 동안 잠깐 보이는 처음 그래프로 보관해 둔 모습을 덮지 않게
  const restoring = savedView !== undefined && savedView.reopened !== reopened && period.loading

  return (
    <SearchResultBody
      key={period.shown.sessionId}
      {...props}
      result={period.shown}
      reopened={reopened}
      resultKey={resultKey}
      savedView={
        savedView?.reopened === reopened && savedView.resultKey === resultKey
          ? savedView
          : undefined
      }
      onViewChange={restoring ? undefined : props.onViewChange}
      filters={{
        ...filters,
        setFilter: (update) => {
          setNotice(undefined)
          setSavedView(undefined)
          setFilter(update)
        },
      }}
      periodRule={period.periodRule}
      preset={period.preset}
      periodStatus={status}
      compared={props.compared ?? ownCompared}
    />
  )
}

interface SearchResultBodyProps extends SearchResultViewProps {
  filters: ReturnType<typeof useResultFilters>
  periodRule?: PeriodRule
  /** 고른 프리셋 기간의 순서와 추천 이유 */
  preset: PeriodResult | null
  periodStatus: PeriodStatus
  reopened: boolean
  resultKey: string
  compared: CompareSelection
}

/**
 * Figma User1 / Main – 오른쪽 패널 토글 · 필터 (480:6732) · 결과 인물 (480:6915) · 접힘 (483:6993)
 * 관계 그래프(Cytoscape + 카드 탐색)가 화면을 채우고, 오른쪽 패널에서 필터 ↔ 결과 인물을 바꿔 봄
 * 그래프와 결과 인물 목록은 고른 사람을 함께 표시
 */
function SearchResultBody({
  question,
  askedAt,
  result,
  embedded = false,
  onAsk,
  asking = false,
  turnHistory,
  askDisabledHint,
  filters,
  periodRule,
  preset,
  periodStatus,
  reopened,
  resultKey,
  savedView,
  onViewChange,
  focusTitle = false,
  buttons,
  compared,
}: SearchResultBodyProps) {
  const mode = useLayoutStore((state) => state.graphLayout)
  const setMode = useLayoutStore((state) => state.setGraphLayout)
  const [panelOpen, setPanelOpen] = useState(true)
  /** 그래프 위아래를 가리는 머리 · 도구 모음 자리 px (GraphPanel이 재서 알려 줌, 그래프 맞춤 여백에 씀) */
  const [chrome, setChrome] = useState<GraphChrome | null>(null)
  // 같은 값이면 상태를 안 바꿈 (크기를 잴 때마다 결과 화면 전체가 다시 그려지지 않게)
  const updateChrome = useCallback(
    (next: GraphChrome) =>
      setChrome((prev) =>
        prev && prev.top === next.top && prev.bottom === next.bottom ? prev : next,
      ),
    [],
  )
  // 사람을 찾은 답이면 추천순 목록부터 보임
  const [panelTab, setPanelTab] = useState<SideTab>(
    result.personAnswer && result.people.length > 0 ? 'people' : 'filter',
  )
  // 정렬 버튼을 누를 때마다 늘어남 — 그래프를 처음부터 다시 배치
  const [tidyKey, setTidyKey] = useState(0)
  // 2.5D에서 특정 층만 집중 보기 중인지 ('처음으로' 버튼 활성 기준에 포함)
  const [layerFocused, setLayerFocused] = useState(false)
  /** 그래프 카드를 끌어 옮겼는지 ('처음으로'로 처음 배치 자리에 되돌릴 수 있음) */
  const [nodesMoved, setNodesMoved] = useState(false)
  // 켜져 있을 때만 노드 클릭 시 이웃을 펼침 (기본 꺼짐: 클릭 시 선택 · 강조만)
  const [expandMode, setExpandMode] = useState(false)
  // 처음 그릴 때는 포커스를 옮기지 않고, 사용자가 열고 닫은 뒤부터 옮김
  const [panelToggled, setPanelToggled] = useState(false)
  const hovered = useHoveredNode()
  // 상세 모달을 연 사람
  const [detailId, setDetailId] = useState<string | null>(null)
  /** 상세에서 이전 · 다음으로 옮길 사람들. 연 순간의 목록 순서 (사람을 고르면 좁혀 보던 목록이 풀려서 따로 둠) */
  const [detailOrder, setDetailOrder] = useState<readonly string[]>([])
  const [comparing, setComparing] = useState(false)

  const { filter, setFilter, reset: resetFilter, clearAll: clearFilter } = filters
  const explorer = useGraphExplorer(
    result,
    filter,
    hovered.hoveredId,
    periodRule,
    savedView?.explorer,
    compared.ids,
  )
  const { state: explorerState } = explorer
  useEffect(() => {
    onViewChange?.({ reopened, question, resultKey, explorer: explorerState, filter })
  }, [onViewChange, reopened, question, resultKey, explorerState, filter])
  // 필터로 숨기거나 흐려진 결과 인물은 없는 사람으로 봄 — 머리 배지 · 결과 인물 버튼 · 목록 · 질문 기록 명수가 다 이 수
  // 그래프에서 프로젝트 · 기술 · 고객사 · 묶음 카드를 고른 경우에는 해당 인원만 오른쪽 목록에 추려 보여 줌
  const { people } = result
  const shownPeople = useMemo(
    () => inPeriodOrder(shownResultPeople(people, explorer.filteredOut), preset),
    [people, explorer.filteredOut, preset],
  )
  const { selectedScope } = explorer
  const scopedPeople = useMemo(
    () =>
      selectedScope
        ? [
            ...shownPeople.filter((person) => selectedScope.personIds.has(person.id)),
            ...selectedScope.otherParticipants,
          ]
        : shownPeople,
    [shownPeople, selectedScope],
  )
  // 프로젝트·기술·묶음을 새로 고르면 오른쪽 패널이 열려 있을 때 결과 인물 탭으로 자연스럽게 전환
  // 이름이 아니라 id로 비교 (펼친 묶음 → 같은 허브 전체처럼 이름이 같아도 범위가 바뀌면 전환)
  const [prevScopeId, setPrevScopeId] = useState<string | null>(null)
  const nextScopeId = selectedScope?.id ?? null
  if (nextScopeId !== prevScopeId) {
    setPrevScopeId(nextScopeId)
    if (nextScopeId !== null && panelOpen && panelTab !== 'people') {
      setPanelTab('people')
    }
  }
  const criteria = result.condition.criteria
    ? CRITERIA_SUMMARY[result.condition.criteria]
    : undefined
  const scope = [result.client, result.program ? `사업 ${result.program.code}` : null]
    .filter(Boolean)
    .join(' · ')
  const businessName = result.program?.name ?? ''
  const businessCode = result.program?.code ?? ''

  const detailPerson = useMemo(() => {
    if (!detailId) return undefined
    const listed = people.find((person) => person.id === detailId)
    if (listed) return { name: listed.name, years: listed.years }
    const node = explorer.nodes.find((n) => n.id === detailId && n.kind === 'person')
    if (node && node.kind === 'person') {
      return { name: node.name, years: node.attrs.careerYears }
    }
    const near = buttons?.near.find((person) => person.personId === detailId)
    const name = near?.personName ?? compared.people.find((person) => person.id === detailId)?.name
    return name ? { name, years: null } : undefined
  }, [detailId, people, explorer.nodes, buttons?.near, compared.people])

  /** 그 사람을 고르고 (그래프 · 카드에 표시) 상세 모달을 엶 */
  const openDetail = (id: string, order: readonly string[]) => {
    explorer.select(id)
    setDetailId(id)
    setDetailOrder(order)
  }
  /** 고르지 않고 상세만 엶 (그래프에 없을 수 있는 사람) */
  const openDetailOnly = (id: string) => {
    setDetailId(id)
    setDetailOrder([])
  }
  /** 상세에서 옆 사람으로 옮겼는지 */
  const detailMovedRef = useRef(false)
  // 창은 닫히면서 처음 연 줄로 포커스를 돌려주므로, 옮겼으면 마지막에 본 사람의 줄로 다시 옮김
  useEffect(() => {
    if (detailId !== null || !detailMovedRef.current) return
    detailMovedRef.current = false
    document
      .querySelector<HTMLElement>(`#${RESULT_SIDE_PANEL_ID} [aria-current]`)
      ?.focus({ preventScroll: true })
  }, [detailId])
  const detailIndex = detailId === null ? -1 : detailOrder.indexOf(detailId)

  /** 그래프에서 비교에 담으면 담은 사람이 보이는 결과 인물 탭을 엶 */
  const compareFromGraph = (person: { id: string; name: string }) => {
    compared.toggle(person)
    setPanelOpen(true)
    setPanelTab('people')
  }

  /** 접힌 버튼으로 그 탭을 바로 열거나, 접기 버튼으로 접음 */
  const togglePanel = (open: boolean, tab = panelTab) => {
    setPanelOpen(open)
    setPanelTab(tab)
    setPanelToggled(true)
  }

  // 결과 인물 목록에 없는 질의 답 (그래프 전체에서 찾은 사람) — 키보드로는 QueryMatchPicker로만 고를 수 있음
  const outsideMatches = useMemo(() => {
    const listed = new Set(people.map((person) => person.id))
    return explorer.query?.items.filter((item) => !listed.has(item.id)) ?? []
  }, [people, explorer.query])

  // 그래프 후속 질의 안내(notes)는 항상 표시, 초기 검색 안내(result.notes)는 단독 화면일 때 표시(embedded일 때는 상위 LiveSearchResultView가 표시)
  // 같은 문구가 두 번 오면 한 번만 보여서 문구 자체를 key로 씀
  const visibleNotes = [
    ...new Set(
      explorer.query && explorer.query.notes.length > 0
        ? explorer.query.notes
        : !embedded
          ? result.notes
          : [],
    ),
  ]

  // 질문 기록: 처음 검색 (결과 인물 수 · 검색 기준) + 답을 받은 후속 질문 (그때 몇 명 · 누구)
  // 명수는 머리 배지와 같은 지금 보이는 결과 인물 수 (필터를 바꾸면 따라 바뀜)
  const countSummary = `${shownPeople.length}명`
  const noResult = people.length === 0
  const historyEntries = useMemo<HistoryEntry[]>(
    () => [
      {
        question,
        summary: criteria ? `${countSummary} · ${criteria}` : countSummary,
        empty: noResult,
        at: askedAt ? new Date(askedAt) : new Date(0),
      },
      ...explorer.history.map(({ result: answer, askedAt: at }) => ({
        question: answer.question,
        summary: summarizeAnswer(answer),
        empty: answer.items.length === 0,
        at,
      })),
    ],
    [question, askedAt, noResult, countSummary, criteria, explorer.history],
  )

  // 질문 기록 상자: 검색 단계를 받으면 단계들(고르면 그 단계 탭), 아니면 처음 검색 + 관계 질의 (고르면 그때 그래프로)
  // 지금 보는 단계 줄은 서버 건수 대신 머리 배지와 같은 지금 보이는 결과 인물로 요약
  // 인물 답(find · top_n)이고 그래프 인물 요약이 있을 때만. 표 결과 · 행에만 사람이 있는 답은 원래 요약 · 빈 결과 판정을 그대로 둠
  const currentTurnIndex =
    result.personAnswer && people.length > 0 ? turnHistory?.current : undefined
  const turnEntries = useMemo<HistoryEntry[] | null>(
    () =>
      turnHistory?.entries.map(({ askedAt: at, ...entry }, index) => ({
        ...entry,
        ...(index === currentTurnIndex && {
          summary: summarizePeople(shownPeople.map((person) => person.name)),
        }),
        at: at === null ? null : at ? new Date(at) : new Date(0),
      })) ?? null,
    [turnHistory?.entries, currentTurnIndex, shownPeople],
  )
  const history: FollowUpHistory =
    turnHistory && turnEntries
      ? { entries: turnEntries, current: turnHistory.current, onPick: turnHistory.onPick }
      : {
          entries: historyEntries,
          current: explorer.currentTurn,
          // 후속 질문 기록은 물었을 때의 필터도 되돌림 (기록의 인원과 그래프가 맞게). 첫 줄은 처음으로와 같음
          onPick: (turn) => {
            // 지금 보는 후속 질문을 다시 고르면 그대로 (뒤로 가기에 같은 단계가 쌓이지 않게)
            if (turn > 0 && turn === explorer.currentTurn) return
            const asked = explorer.history[turn - 1]
            if (asked) setFilter(asked.filter)
            explorer.restore(turn)
          },
        }

  // 펼치기를 다 되돌린 뒤의 '뒤로'는 이어 물은 앞 질문으로 (답을 기다리는 중이면 안 됨)
  const previousTurn = asking ? null : (turnHistory?.previous ?? null)
  const goBack = () => {
    if (explorer.canGoBack) {
      const previousFilter = explorer.back()
      if (previousFilter) setFilter(previousFilter)
    } else if (previousTurn !== null) {
      turnHistory?.onPick(previousTurn)
    }
  }

  return (
    <div
      className={
        embedded
          ? 'flex flex-1 flex-col gap-3 max-[60rem]:flex-none'
          : 'flex min-h-0 flex-1 flex-col gap-4 px-6 py-4'
      }
    >
      {visibleNotes.length > 0 && (
        <div
          role="status"
          className="flex flex-col gap-1 rounded-xl border border-subtle bg-subtle px-4 py-2.5 text-body-medium text-secondary"
        >
          {visibleNotes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      {explorer.failedMessage && (
        <p
          role="alert"
          className="rounded-xl border border-subtle bg-subtle px-4 py-2.5 text-body-medium text-primary"
        >
          {explorer.failedMessage}
        </p>
      )}
      {/* 그래프 줄은 최소 400px(embedded도 같음. 안내가 붙어도 그래프 줄 400px은 지키고, 모자라면 결과 화면이 스크롤). 창이 낮으면 그래프가 0으로 찌그러지는 대신 본문이 스크롤됨.
          창이 60rem보다 좁으면 오른쪽 패널을 그래프 아래로 내려서 그래프 가로 폭을 확보 (사이드바 레일 + 패널) */}
      <div className="flex min-h-100 flex-1 gap-4 max-[60rem]:flex-none max-[60rem]:flex-col">
        <GraphPanel
          className="flex-1 max-[60rem]:h-100 max-[60rem]:flex-none"
          onChromeChange={updateChrome}
          header={
            <ResultHeader
              title={question}
              count={shownPeople.length}
              criteria={criteria}
              scope={scope || undefined}
              takeFocus={focusTitle}
            />
          }
          panelButtons={
            !panelOpen && (
              <div className="flex items-center gap-2">
                <PanelOpenButton
                  icon="sliders"
                  label="필터"
                  controls={RESULT_SIDE_PANEL_ID}
                  // 접기 직전에 보던 탭의 버튼이 포커스를 이어받음
                  autoFocus={panelTab === 'filter'}
                  onClick={() => togglePanel(true, 'filter')}
                />
                <PanelOpenButton
                  icon="user"
                  label="결과 인물"
                  count={shownPeople.length}
                  controls={RESULT_SIDE_PANEL_ID}
                  autoFocus={panelTab === 'people'}
                  onClick={() => togglePanel(true, 'people')}
                />
              </div>
            )
          }
          canvas={
            <ResultGraphCanvas
              explorer={explorer}
              // 그래프 노드는 머물 때만 강조 · 말풍선 (결과 인물 줄은 바로)
              hover={{
                hoveredId: hovered.hoveredId,
                hover: hovered.hoverSoon,
                unhover: hovered.unhoverSoon,
              }}
              mode={mode}
              expandMode={expandMode}
              tidyKey={tidyKey}
              onLayerFocusChange={setLayerFocused}
              onNodesMovedChange={setNodesMoved}
              people={people}
              shownCount={shownPeople.length}
              businessName={businessName}
              onOpenDetail={(id) =>
                openDetail(
                  id,
                  shownPeople.map((person) => person.id),
                )
              }
              compared={compared}
              onCompare={compareFromGraph}
              chrome={chrome}
            />
          }
          toolbar={
            <GraphToolbar
              mode={mode}
              onModeChange={(nextMode) => {
                if (nextMode === mode) return
                setTidyKey(0)
                // 보기 방식을 바꾸면 새로 배치하므로 옮긴 자리는 사라짐
                setNodesMoved(false)
                setMode(nextMode)
              }}
              pathOnly={explorer.pathOnly}
              onPathOnlyChange={explorer.setPathOnly}
              onTidy={() => setTidyKey((key) => key + 1)}
              status={explorer.status}
              notice={explorer.queryNotice}
              onClearFilter={clearFilter}
            />
          }
          inputNotice={explorer.expandNotice}
          inputAction={
            <div className="flex items-center gap-2">
              <GraphExpandToggle active={expandMode} onToggle={() => setExpandMode((on) => !on)} />
              <GraphBackButton
                canGoBack={explorer.canGoBack || previousTurn !== null}
                toPreviousTurn={!explorer.canGoBack && previousTurn !== null}
                onBack={goBack}
              />
              <GraphResetButton
                canReset={explorer.canReset || nodesMoved || (mode === 'layers' && layerFocused)}
                onReset={explorer.reset}
              />
            </div>
          }
          onAsk={onAsk ?? explorer.runQuery}
          asking={onAsk ? asking : explorer.queryPending}
          askDisabledHint={askDisabledHint}
          history={history}
        />
        {/* 결과 인물 목록에 없는 질의 답을 키보드로 고르는 칸 (Tab으로 들어올 때만 보임). 그래프 → 오른쪽 패널 순서 사이 */}
        {outsideMatches.length > 0 && (
          <QueryMatchPicker
            matches={outsideMatches}
            selectedId={explorer.selectedId}
            // 좁은 창에서 패널을 지나며 본문이 내려가 있으면 그래프 패널도 화면 안으로
            onSelect={(id) => {
              explorer.select(id, true)
              document
                .querySelector('section[aria-label="관계 그래프"]')
                ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
            }}
          />
        )}
        {panelOpen && (
          <ResultSidePanel
            // 넓은 창에서는 패널 내용 높이가 그래프 줄 높이를 늘리지 않게(size containment) — 줄 높이에 맞춰 늘어나고 안에서 스크롤
            className="w-70 shrink-0 max-[60rem]:w-full min-[60rem]:[contain:size]"
            tab={panelTab}
            onTabChange={setPanelTab}
            onCollapse={() => togglePanel(false)}
            // 탭 숫자는 머리 배지 · 접힌 버튼과 같은 결과 인물 수. 고른 범위 인원은 목록 위 'N명 표시 중'
            peopleCount={shownPeople.length}
            focusOnOpen={panelToggled}
            filter={
              <FilterContent
                filter={filter}
                onChange={setFilter}
                onReset={resetFilter}
                facets={explorer.facets}
                periodYears={explorer.periodYears}
                periodStatus={periodStatus}
              />
            }
            people={
              <PeoplePanel
                buttons={buttons}
                inPeriod={periodStatus.server && hasPeriodFilter(filter.period)}
                // 그래프에 없는 사람이라 고르지 않고 상세만 엶
                onOpenNear={(person) => openDetailOnly(person.personId)}
                compared={compared}
                onCompare={() => setComparing(true)}
                people={scopedPeople}
                selectedId={explorer.selectedId}
                matchedIds={explorer.matchedIds}
                scope={
                  selectedScope
                    ? {
                        label: selectedScope.label,
                        onClear: () => explorer.select(null),
                      }
                    : null
                }
                onOpen={(id) =>
                  openDetail(
                    id,
                    scopedPeople.map((person) => person.id),
                  )
                }
                onHover={hovered.hover}
                onUnhover={hovered.unhover}
              />
            }
          />
        )}
      </div>
      <ComparePeopleDialog
        open={comparing}
        people={compared.people}
        onClose={() => setComparing(false)}
        // 그래프에 없는 사람일 수도 있어 고르지 않고 상세만 엶
        onOpenDetail={(person) => openDetailOnly(person.id)}
      />
      <PersonDetailModal
        personId={detailId}
        businessCode={businessCode}
        person={detailPerson}
        resultPeople={preset?.personIds ?? result.resultPersonIds}
        position={
          detailIndex < 0
            ? undefined
            : {
                index: detailIndex,
                total: detailOrder.length,
                onMove: (step) => {
                  detailMovedRef.current = true
                  openDetail(detailOrder[detailIndex + step], detailOrder)
                },
              }
        }
        compared={compared}
        onClose={() => setDetailId(null)}
      />
    </div>
  )
}
