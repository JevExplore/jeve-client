import { createContext, use, useCallback, useMemo, useState } from 'react'
import { useQueries, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useLocation, useParams } from 'react-router'

import { historyQueries } from '@/api/query-keys'
import {
  getUnavailableReplay,
  type ReopenReadyResponse,
  type ReplayStep,
  type SearchReadyResponse,
} from '@/api/search'
import { getApiErrorCode, getApiErrorMessage } from '@/api/response'
import { useQuerySession } from '@/common/hooks/useQuerySession'
import {
  PersonDetailModal,
  SearchResultView,
  toGraphSearchResult,
  type CompareSelection,
  type GraphView,
  useCompareSelection,
} from '@/features/graph'
import { useHistoryStore, type QuestionRecord } from '@/features/history'
import {
  LiveSearchResultView,
  nearPeopleOf,
  SearchEndNotice,
  useAskQuestion,
  useSearchSessionStore,
  type GraphTurnProps,
  type PersonDetailProps,
  type SearchSessionEntry,
  type SearchTurn,
} from '@/features/search'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 응답 하나를 그래프 결과로 한 번만 변환 (인물 id를 구할 때와 그릴 때 같은 결과를 씀) */
const graphResults = new WeakMap<SearchReadyResponse, ReturnType<typeof toGraphSearchResult>>()
function graphResultOf(response: SearchReadyResponse) {
  if (!graphResults.has(response)) graphResults.set(response, toGraphSearchResult(response))
  return graphResults.get(response) ?? null
}

function hasGraphTurn(turn: SearchTurn) {
  return graphResultOf(turn.response) !== null
}

/**
 * 질문 단계별로 보던 그래프. 이전 질문으로 돌아가도 펼친 것이 그대로 있게 이 기록을 보는 동안만 들고 있음
 * 저장된 단계를 다시 열면 LiveSearchResultView가 새로 만들어져서 그 위인 페이지에 둠. 화면을 다시 그릴 값이 아니라 Map 그대로
 */
interface GraphViews {
  byTurn: Map<string, GraphView>
  /** 이 기록에서 질문 단계를 옮긴 적이 있는지 (단계를 옮기면 화면이 새로 만들어져 포커스가 사라짐) */
  moved: Set<'turn'>
}
const newGraphViews = (): GraphViews => ({ byTurn: new Map(), moved: new Set() })
const GraphViewsContext = createContext<GraphViews>(newGraphViews())
/** 비교에 담은 사람. 정렬을 바꾸거나 이어 물어도 이 기록을 보는 동안은 그대로 */
const ComparedContext = createContext<CompareSelection | undefined>(undefined)

/** 그래프 응답 한 단계 — 그래프 안 검색창 질문은 LiveSearchResultView의 검색 이어 묻기로 보내 기록에 꼬리 질문으로 남김 */
function GraphTurn({
  turn,
  onAsk,
  asking,
  askDisabledHint,
  focusTitle,
  turnHistory,
  periodSource,
  onSessionChange,
  initialPeriod,
  onPeriodChange,
  onRefine,
  refineDisabled,
}: GraphTurnProps) {
  const views = use(GraphViewsContext)
  const compared = use(ComparedContext)
  // 서버는 기록을 다시 열 때마다 새 sessionId를 줘서, 기록이 있으면 기록 · 단계로 구분
  const turnKey = periodSource
    ? `${periodSource.historyId}:${periodSource.step}`
    : turn.response.sessionId
  const saveView = useCallback(
    (view: GraphView) => void views.byTurn.set(turnKey, view),
    [views, turnKey],
  )
  const { orders, suggestions, conditions } = turn.response
  const near = useMemo(() => nearPeopleOf(turn.response), [turn.response])
  const buttons = useMemo(
    () => ({
      orders: orders ?? [],
      suggestions: suggestions ?? [],
      conditions: conditions ?? [],
      near,
      onRefine,
      disabled: refineDisabled,
    }),
    [orders, suggestions, conditions, near, onRefine, refineDisabled],
  )
  const graphResult = graphResultOf(turn.response)
  if (!graphResult) return null
  return (
    <SearchResultView
      savedView={views.byTurn.get(turnKey)}
      onViewChange={saveView}
      question={turn.question}
      askedAt={turn.askedAt}
      result={graphResult}
      onAsk={onAsk}
      asking={asking}
      askDisabledHint={askDisabledHint}
      turnHistory={{
        ...turnHistory,
        onPick: (index) => {
          views.moved.add('turn')
          turnHistory.onPick(index)
        },
      }}
      focusTitle={focusTitle || views.moved.has('turn')}
      periodSource={periodSource}
      onSessionChange={onSessionChange}
      initialPeriod={initialPeriod}
      onPeriodChange={onPeriodChange}
      buttons={buttons}
      compared={compared}
      embedded
    />
  )
}

/** 그래프가 없는 결과(0명)에서 조건이 하나만 안 맞는 사람의 상세 */
function NearPersonDetail({ person, onClose }: PersonDetailProps) {
  return (
    <PersonDetailModal
      personId={person?.personId ?? null}
      businessCode=""
      person={person?.personName ? { name: person.personName, years: null } : undefined}
      onClose={onClose}
    />
  )
}

/** 다시 연 단계들의 조회 상태. 함수가 그대로여야 결과가 같을 때 같은 값을 돌려줌 */
const combineReplays = (results: UseQueryResult<ReopenReadyResponse | null>[]) => ({
  data: results.map(({ data, dataUpdatedAt }) => ({ data, dataUpdatedAt })),
  errors: results.map(({ error }) => error),
  fetching: results.map(({ isFetching }) => isFetching),
})

/** 다시 열기 응답 → 결과 한 단계 */
function toTurn(
  replay: ReopenReadyResponse,
  record: QuestionRecord | undefined,
  receivedAt: number,
): SearchTurn {
  const step = replay.selectedStep ?? (replay.questions?.length || 1)
  const saved = replay.steps?.find((one) => one.step === step)
  return {
    step,
    // 질문을 안 주던 서버면 기록 목록의 처음 질문
    question: saved?.question ?? replay.questions?.at(-1) ?? record?.question ?? '',
    askedAt: saved?.askedAt ?? record?.askedAt ?? new Date(receivedAt).toISOString(),
    response: replay,
  }
}

/** 단계 목록을 안 주던 서버면 질문만 남은 줄로 (다시 열 수 없음) */
function stepsOf(replay: ReopenReadyResponse): ReplayStep[] {
  return (
    replay.steps ??
    (replay.questions ?? []).map((question, index) => ({
      step: index + 1,
      question,
      replayable: false,
    }))
  )
}

function SearchResultContent() {
  const { questionId } = useParams()
  const [graphViews] = useState(newGraphViews)
  const compared = useCompareSelection()
  /** 이 화면에서 다시 연 지난 단계들 */
  const [openedSteps, setOpenedSteps] = useState<number[]>([])
  /** 그중 지금 고른 단계. 없으면 이 탭에서 마지막에 물은 결과나 기록의 마지막 단계 */
  const [wantedStep, setWantedStep] = useState<number>()
  /** 단계를 고르기 전에 보던 결과의 sessionId. 못 불러오면 여기로 돌아감 */
  const [leftId, setLeftId] = useState<string>()
  const querySession = useQuerySession()
  const record = useHistoryStore((state) => state.records.find((r) => r.id === questionId))
  const isDeleted = useSearchSessionStore(
    (state) => questionId !== undefined && state.deletedHistoryIds.has(questionId),
  )
  const cachedSession = useSearchSessionStore((state) =>
    questionId &&
    !state.deletedHistoryIds.has(questionId) &&
    Object.hasOwn(state.sessions, questionId)
      ? state.sessions[questionId]
      : undefined,
  )
  const { ask, pending: rerunPending, endState, errorMessage } = useAskQuestion()

  const queryClient = useQueryClient()
  const canReopen = Boolean(questionId && !isDeleted && UUID_PATTERN.test(questionId))
  const lastQuery = useQuery({
    ...historyQueries.result(querySession, questionId ?? ''),
    enabled: canReopen && !cachedSession,
  })
  const opened = useQueries({
    queries: openedSteps.map((step) => ({
      ...historyQueries.result(querySession, questionId ?? '', step),
      enabled: canReopen,
      // 한 번 연 단계는 이 화면을 보는 동안 다시 받지 않음
      staleTime: Infinity,
    })),
    combine: combineReplays,
  })
  const { data: lastData, dataUpdatedAt: lastUpdatedAt, error: lastError } = lastQuery

  /** 이 탭에서 물은 결과 + 이 화면에서 다시 연 단계 + 서버가 알려 준 전체 단계 */
  const { session, shown } = useMemo(() => {
    const last = lastData && !lastError ? toTurn(lastData, record, lastUpdatedAt) : undefined
    const turns = cachedSession ? [...cachedSession.turns] : last ? [last] : []
    const shownByDefault = turns.at(-1)
    const stepLists = [cachedSession?.steps ?? [], last && lastData ? stepsOf(lastData) : []]
    for (const { data, dataUpdatedAt } of opened.data) {
      if (!data) continue
      const turn = toTurn(data, record, dataUpdatedAt)
      if (!turns.some(({ step }) => step === turn.step)) turns.push(turn)
      stepLists.push(stepsOf(data))
    }
    const failed = new Set<number>()
    for (const error of [lastError, ...opened.errors]) {
      const replay = getUnavailableReplay(error)
      if (!replay) continue
      failed.add(replay.selectedStep)
      stepLists.push(replay.steps)
    }
    // 단계는 늘기만 하므로 가장 긴 목록이 최신
    const steps = stepLists
      .reduce((longest, list) => (list.length > longest.length ? list : longest))
      .map((step) => (failed.has(step.step) ? { ...step, replayable: false } : step))
    const entry: SearchSessionEntry | null = questionId
      ? { key: questionId, historyId: questionId, ...cachedSession, turns, steps }
      : null
    return {
      session: entry,
      shown:
        wantedStep === undefined
          ? (turns.find(({ response }) => response.sessionId === leftId) ??
            shownByDefault ??
            turns.at(-1))
          : turns.find(({ step }) => step === wantedStep),
    }
  }, [
    cachedSession,
    lastData,
    lastError,
    lastUpdatedAt,
    leftId,
    opened,
    questionId,
    record,
    wantedStep,
  ])

  /** 단계를 다시 불러옴. step이 없으면 기록의 마지막 단계 */
  const reload = (step?: number) =>
    void queryClient.refetchQueries({
      queryKey: historyQueries.result(querySession, questionId ?? '', step).queryKey,
      exact: true,
    })

  const openStep = (step: number, from?: SearchTurn) => {
    if (from) setLeftId(from.response.sessionId)
    if (openedSteps.includes(step)) {
      // 연결이 끊겨 못 받았던 단계를 다시 고름
      if (opened.errors[openedSteps.indexOf(step)]) reload(step)
    } else if (!session?.turns.some((turn) => turn.step === step)) {
      setOpenedSteps((steps) => [...steps, step])
    }
    setWantedStep(step)
  }

  if (isDeleted) {
    return (
      <p className="flex flex-1 items-center justify-center text-body-lead text-placeholder">
        질문 기록을 찾을 수 없어요.
      </p>
    )
  }

  if (session && shown) {
    return (
      <GraphViewsContext value={graphViews}>
        <ComparedContext value={compared}>
          <LiveSearchResultView
            key={`${session.key}:${wantedStep ?? 'last'}`}
            session={session}
            shown={shown}
            onOpenStep={openStep}
            cameFromStep={wantedStep !== undefined}
            hasGraph={hasGraphTurn}
            GraphTurn={GraphTurn}
            PersonDetail={NearPersonDetail}
          />
        </ComparedContext>
      </GraphViewsContext>
    )
  }

  if (!questionId) {
    return (
      <p className="flex flex-1 items-center justify-center text-body-lead text-placeholder">
        질문 기록을 찾을 수 없어요.
      </p>
    )
  }

  if (questionId.startsWith('session-')) {
    return (
      <p className="flex flex-1 items-center justify-center text-body-lead text-placeholder">
        기록이 저장되지 않은 검색 결과라 새로고침 후에는 다시 열 수 없어요.
      </p>
    )
  }

  const wantedIndex = wantedStep === undefined ? -1 : openedSteps.indexOf(wantedStep)
  const error = wantedIndex < 0 ? lastError : opened.errors[wantedIndex]
  const reopening = wantedIndex < 0 ? lastQuery.isFetching : opened.fetching[wantedIndex]
  if (canReopen && reopening) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 py-10 text-body-lead text-placeholder">
        <span
          aria-hidden="true"
          className="size-6 animate-spin rounded-full border-2 border-brand border-t-transparent"
        />
        <p>저장된 검색 결과를 불러오고 있어요…</p>
      </div>
    )
  }

  if (canReopen && error) {
    const code = getApiErrorCode(error)
    if (code === 'SEARCH4043') {
      return (
        <p className="flex flex-1 items-center justify-center text-body-lead text-placeholder">
          질문 기록을 찾을 수 없어요.
        </p>
      )
    }

    const isUnavailableReplay = code === 'SEARCH4091'
    const steps = session?.steps ?? []
    const fallbackNotice = isUnavailableReplay
      ? steps.some((step) => step.replayable)
        ? '이 단계의 결과를 다시 열 수 없어요. 열 수 있는 다른 단계를 선택할 수 있어요.'
        : '이 단계의 결과를 다시 열 수 없어요. 아래 버튼으로 새 검색을 실행해 주세요.'
      : (getApiErrorMessage(error) ?? '저장된 검색 결과를 불러오지 못했어요.')

    return (
      <div className="flex flex-1 items-center justify-center px-8 py-10">
        <div className="rounded-2xl flex w-150 max-w-full flex-col gap-4 border border-subtle bg-surface p-6">
          <div className="flex flex-col gap-1.5">
            <span className="text-label-nav text-placeholder">저장된 질문 기록</span>
            <h1 className="text-title-page text-primary">{record?.question ?? '이전 검색 기록'}</h1>
            {record?.resultCount !== undefined && (
              <span className="text-body-medium text-secondary">
                이전 결과 {record.resultCount}건
              </span>
            )}
          </div>
          <p className="text-body-medium leading-relaxed text-secondary">{fallbackNotice}</p>
          {isUnavailableReplay && steps.length > 0 && (
            <ul aria-label="저장된 검색 단계" className="flex flex-col gap-2">
              {steps.map((step) => {
                // 다시 만들 수 없어도 이 탭에 결과가 있으면 볼 수 있음
                const viewable =
                  step.replayable || session?.turns.some((turn) => turn.step === step.step)
                return (
                  <li key={step.step}>
                    <button
                      type="button"
                      disabled={!viewable || rerunPending}
                      onClick={() => openStep(step.step)}
                      className="w-full rounded-md border border-subtle px-3 py-2 text-left text-body-medium hover:bg-subtle disabled:text-placeholder"
                    >
                      {step.step}. {step.question}
                      {!viewable && ' · 다시 열 수 없음'}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          {endState && (
            <SearchEndNotice
              {...endState}
              onExample={(example) => void ask(example)}
              disabled={rerunPending}
            />
          )}
          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-subtle bg-subtle px-4 py-3 text-body-medium text-primary"
            >
              {errorMessage}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {session && session.turns.length > 0 && (
              <button
                type="button"
                disabled={rerunPending}
                onClick={() => setWantedStep(undefined)}
                className="rounded-lg border border-subtle bg-surface px-4 py-2 text-label-strong text-secondary hover:border-strong disabled:opacity-60"
              >
                보던 결과로 돌아가기
              </button>
            )}
            {record && (
              <button
                type="button"
                disabled={rerunPending}
                onClick={() => void ask(record.question)}
                className="rounded-lg bg-action-primary px-4 py-2 text-label-strong text-on-brand transition-colors hover:bg-action-primary-hover disabled:opacity-60"
              >
                {rerunPending ? '검색 중…' : '새 검색으로 다시 실행'}
              </button>
            )}
            {!isUnavailableReplay && (
              <button
                type="button"
                onClick={() => reload(wantedStep)}
                className="rounded-lg border border-subtle bg-surface px-4 py-2 text-label-strong text-secondary transition-colors hover:border-strong hover:text-primary disabled:opacity-60"
              >
                다시 불러오기
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <p className="flex flex-1 items-center justify-center text-body-lead text-placeholder">
      질문 기록을 찾을 수 없어요.
    </p>
  )
}

/**
 * User1 검색 결과 — 실시간 검색 결과 · 이어 묻기 · 저장된 기록 다시 열기.
 * 위치 키로 리마운트해 다른 기록으로 이동하면 이전 화면의 재실행 요청을 취소한다.
 */
export default function SearchResultPage() {
  const { key } = useLocation()
  const { version } = useQuerySession()
  return <SearchResultContent key={`${key}:${version}`} />
}
