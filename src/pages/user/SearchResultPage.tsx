import { createContext, use, useCallback, useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation, useParams } from 'react-router'

import { historyQueries } from '@/api/query-keys'
import { getUnavailableReplay, type SearchReadyResponse } from '@/api/search'
import { getApiErrorCode, getApiErrorMessage } from '@/api/response'
import { useQuerySession } from '@/common/hooks/useQuerySession'
import {
  PersonDetailModal,
  SearchResultView,
  toGraphSearchResult,
  type GraphView,
} from '@/features/graph'
import { useHistoryStore } from '@/features/history'
import {
  LiveSearchResultView,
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
  // 서버는 기록을 다시 열 때마다 새 sessionId를 줘서, 기록이 있으면 기록 · 단계로 구분
  const turnKey = periodSource
    ? `${periodSource.historyId}:${periodSource.step}`
    : turn.response.sessionId
  const saveView = useCallback(
    (view: GraphView) => void views.byTurn.set(turnKey, view),
    [views, turnKey],
  )
  const { orders, suggestions, conditions, near } = turn.response
  const buttons = useMemo(
    () => ({
      orders: orders ?? [],
      suggestions: suggestions ?? [],
      conditions: conditions ?? [],
      near: near ?? [],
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

function SearchResultContent() {
  const { questionId } = useParams()
  const [graphViews] = useState(newGraphViews)
  const [requestedStep, setRequestedStep] = useState<number>()
  const [minimumLatestStep, setMinimumLatestStep] = useState<number>()
  const [latestSource, setLatestSource] = useState<
    { kind: 'server'; previous: SearchSessionEntry } | { kind: 'local' }
  >()
  const [failedReplaySteps, setFailedReplaySteps] = useState<ReadonlySet<number>>(() => new Set())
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
  const replaceReopenedSession = useSearchSessionStore((state) => state.replaceReopenedSession)
  const { ask, pending: rerunPending, endState, errorMessage } = useAskQuestion()
  const latestLocalStep = cachedSession
    ? (cachedSession.earlierQuestions?.length ?? 0) + cachedSession.turns.length
    : 0
  const localTail = cachedSession?.turns.at(-1)?.response
  const hasSavedLocalTail = localTail?.historyId === questionId
  const refreshSource = latestSource?.kind === 'server' ? latestSource.previous : undefined
  if (refreshSource && refreshSource !== cachedSession) {
    setLatestSource(undefined)
  }
  const refreshingLatest =
    requestedStep === undefined && refreshSource !== undefined && refreshSource === cachedSession
  const viewingLocalFallback = requestedStep === undefined && latestSource?.kind === 'local'
  const useCachedLatest =
    requestedStep === undefined &&
    cachedSession !== undefined &&
    !refreshingLatest &&
    (viewingLocalFallback ||
      minimumLatestStep === undefined ||
      latestLocalStep >= minimumLatestStep)

  const canReopen = Boolean(
    questionId && !isDeleted && !useCachedLatest && UUID_PATTERN.test(questionId),
  )

  const reopenQuery = useQuery({
    ...historyQueries.result(querySession, questionId ?? '', requestedStep),
    enabled: canReopen,
  })

  const unavailableReplay = getUnavailableReplay(reopenQuery.error)
  // 과거 단계의 응답에서 더 최신 단계를 확인하면 오래된 기본 조회 캐시도 사용하지 않는다.
  const latestResponseTooOld =
    requestedStep === undefined &&
    minimumLatestStep !== undefined &&
    reopenQuery.data != null &&
    (reopenQuery.data.selectedStep ?? 0) < minimumLatestStep
  const waitingForLatest = refreshingLatest && reopenQuery.isFetching
  const replayData =
    reopenQuery.isError || latestResponseTooOld || waitingForLatest ? undefined : reopenQuery.data
  const replayIsReadOnly = !useCachedLatest && replayData?.canFollowUp === false
  const savedSteps = (replayData?.steps ?? unavailableReplay?.steps)?.map((step) =>
    failedReplaySteps.has(step.step) ? { ...step, replayable: false } : step,
  )
  const lastSavedStep = savedSteps?.at(-1)?.step

  const showLatest = (knownStep: number | undefined) => {
    const mustRefresh =
      cachedSession &&
      (viewingLocalFallback ||
        (knownStep !== undefined && (!hasSavedLocalTail || latestLocalStep < knownStep)))
    setLatestSource(mustRefresh ? { kind: 'server', previous: cachedSession } : undefined)
    if (knownStep !== undefined) setMinimumLatestStep(knownStep)
    setRequestedStep(undefined)
    if (requestedStep === undefined && canReopen) void reopenQuery.refetch()
  }

  const rememberReplayFailure = () => {
    if (unavailableReplay) {
      setFailedReplaySteps((previous) => new Set([...previous, unavailableReplay.selectedStep]))
    }
  }

  const showLocalFallback = () => {
    rememberReplayFailure()
    setLatestSource({ kind: 'local' })
    setRequestedStep(undefined)
  }

  const pickSavedStep = (step: number) => {
    rememberReplayFailure()
    if (step === lastSavedStep) {
      showLatest(step)
    } else {
      if (lastSavedStep !== undefined) setMinimumLatestStep(lastSavedStep)
      setLatestSource(undefined)
      setRequestedStep(step)
    }
  }

  // 결과 조회가 기록 목록보다 먼저 끝나더라도, 목록이 도착하면 첫 턴 질문·시각을 최신 기록과 결합
  const resolvedSession = useMemo<SearchSessionEntry | null>(() => {
    // questions는 선택한 단계까지의 질문이고 steps는 전체 기록이다.
    const questions = replayData?.questions?.filter((question) => question.trim()) ?? []
    const selectedStep = replayData?.steps?.find((step) => step.step === replayData.selectedStep)
    const base: SearchSessionEntry | null =
      (useCachedLatest ? cachedSession : undefined) ??
      (questionId && replayData
        ? {
            key: questionId,
            historyId: questionId,
            earlierQuestions: questions.slice(0, -1),
            earlierSteps: replayData.steps?.slice(0, questions.length - 1),
            turns: [
              {
                question: selectedStep?.question ?? questions.at(-1) ?? record?.question ?? '',
                askedAt:
                  selectedStep?.askedAt ??
                  record?.askedAt ??
                  (reopenQuery.dataUpdatedAt > 0
                    ? new Date(reopenQuery.dataUpdatedAt).toISOString()
                    : ''),
                response: replayData,
              },
            ],
          }
        : null)

    if (!base) return null
    if (!record || base.turns.length === 0) return base

    // 첫 질문이 비어 있을 때만 기록으로 채움 (꼬리 질문에서 기록이 처음 생기면 기록 질문이 꼬리 질문이라 덮으면 안 됨)
    const [firstTurn, ...laterTurns] = base.turns
    if (firstTurn.question) return base
    return {
      ...base,
      turns: [{ ...firstTurn, question: record.question, askedAt: record.askedAt }, ...laterTurns],
    }
  }, [cachedSession, questionId, replayData, reopenQuery.dataUpdatedAt, record, useCachedLatest])

  const readyToReplaceLatest =
    refreshingLatest &&
    replayData != null &&
    replayData.historyId === questionId &&
    replayData.canFollowUp !== false
  useEffect(() => {
    if (readyToReplaceLatest && refreshSource && resolvedSession) {
      replaceReopenedSession(refreshSource, resolvedSession, querySession.version)
    }
  }, [
    querySession.version,
    readyToReplaceLatest,
    refreshSource,
    replaceReopenedSession,
    resolvedSession,
  ])

  if (isDeleted) {
    return (
      <p className="flex flex-1 items-center justify-center text-body-lead text-placeholder">
        질문 기록을 찾을 수 없어요.
      </p>
    )
  }

  if (resolvedSession && (!refreshingLatest || replayIsReadOnly)) {
    return (
      <GraphViewsContext value={graphViews}>
        {viewingLocalFallback && (
          <button
            type="button"
            className="self-start px-8 pt-4 text-body-medium text-brand hover:underline"
            onClick={() => showLatest(minimumLatestStep)}
          >
            저장된 최신 결과 다시 불러오기
          </button>
        )}
        {requestedStep !== undefined &&
          cachedSession &&
          savedSteps?.at(-1)?.replayable === false && (
            <button
              type="button"
              className="self-start px-8 pt-4 text-body-medium text-brand hover:underline"
              onClick={showLocalFallback}
            >
              이 탭의 이전 결과 보기
            </button>
          )}
        <LiveSearchResultView
          key={`${resolvedSession.key}:${requestedStep ?? 'latest'}`}
          savedSelection={
            (requestedStep !== undefined || replayIsReadOnly) &&
            savedSteps &&
            replayData?.selectedStep !== undefined
              ? { steps: savedSteps, current: replayData.selectedStep }
              : undefined
          }
          onPickSavedStep={pickSavedStep}
          cameFromStep={minimumLatestStep !== undefined}
          failedReplaySteps={failedReplaySteps}
          followUpBlocked={
            viewingLocalFallback
              ? '이 탭에 남은 결과예요. 이어서 물으려면 저장된 최신 결과를 불러와 주세요.'
              : undefined
          }
          session={resolvedSession}
          hasGraph={hasGraphTurn}
          GraphTurn={GraphTurn}
          PersonDetail={NearPersonDetail}
        />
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

  if (
    canReopen &&
    (reopenQuery.isPending ||
      waitingForLatest ||
      (latestResponseTooOld && reopenQuery.isFetching) ||
      (readyToReplaceLatest && resolvedSession))
  ) {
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

  if (
    canReopen &&
    (reopenQuery.isError || latestResponseTooOld || (refreshingLatest && replayData != null))
  ) {
    const code = getApiErrorCode(reopenQuery.error)
    if (code === 'SEARCH4043') {
      return (
        <p className="flex flex-1 items-center justify-center text-body-lead text-placeholder">
          질문 기록을 찾을 수 없어요.
        </p>
      )
    }

    const isUnavailableReplay = code === 'SEARCH4091'
    const fallbackNotice = isUnavailableReplay
      ? savedSteps?.some((step) => step.replayable)
        ? '이 단계의 결과를 다시 열 수 없어요. 열 수 있는 다른 단계를 선택할 수 있어요.'
        : '이 단계의 결과를 다시 열 수 없어요. 아래 버튼으로 새 검색을 실행해 주세요.'
      : (getApiErrorMessage(reopenQuery.error) ?? '저장된 검색 결과를 불러오지 못했어요.')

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
          {unavailableReplay && (
            <ul aria-label="저장된 검색 단계" className="flex flex-col gap-2">
              {savedSteps?.map((step) => (
                <li key={step.step}>
                  <button
                    type="button"
                    disabled={!step.replayable || rerunPending}
                    onClick={() => pickSavedStep(step.step)}
                    className="w-full rounded-md border border-subtle px-3 py-2 text-left text-body-medium hover:bg-subtle disabled:text-placeholder"
                  >
                    {step.step}. {step.question}
                    {!step.replayable && ' · 다시 열 수 없음'}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {requestedStep !== undefined && !unavailableReplay && (
            <button
              type="button"
              onClick={() => showLatest(minimumLatestStep)}
              className="self-start text-brand"
            >
              마지막 단계로 돌아가기
            </button>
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
            {cachedSession && (
              <button
                type="button"
                disabled={rerunPending || reopenQuery.isFetching}
                onClick={showLocalFallback}
                className="rounded-lg border border-subtle bg-surface px-4 py-2 text-label-strong text-secondary hover:border-strong disabled:opacity-60"
              >
                이 탭의 이전 결과 보기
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
                disabled={reopenQuery.isFetching}
                onClick={() => void reopenQuery.refetch()}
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
