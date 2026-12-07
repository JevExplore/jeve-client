import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ComponentType,
} from 'react'
import { isCancel } from 'axios'
import { useNavigate } from 'react-router'

import { getApiErrorCode, getApiErrorMessage } from '@/api/response'
import {
  sendSearchQuestion,
  type NotFoundItem,
  type ReplayStep,
  type SearchReadyResponse,
} from '@/api/search'
import { useAuthStore } from '@/common/stores/auth-store'
import { useHistoryStore } from '@/features/history'
import { searchResultPath } from '@/router/paths'

import { commitInitialSearchResult } from '../hooks/useAskQuestion'
import { QUESTION_MAX, questionTextSchema } from '../schemas'
import {
  useSearchSessionStore,
  type SearchSessionEntry,
  type SearchTurn,
} from '../stores/search-session-store'
import SearchEndNotice from './SearchEndNotice'
import SendButton from './SendButton'

/** 그래프 안 검색창 질문 — 검색 이어 묻기(/search/questions)로 보내 질문 기록에 꼬리 질문 단계로 저장 */
export interface GraphFollowUp {
  /** 보냈으면 true (입력창을 비움). 답을 기다리는 중이거나 보낼 수 없는 질문이면 false */
  onAsk: (question: string) => boolean
  asking: boolean
}

export interface GraphTurnView {
  /** 그래프 카드에 든 결과 인물 (그래프에 안 뜬 결과를 따로 보여 줄 때 씀) */
  personIds: ReadonlySet<string>
}

/** 그래프 안 질문 기록 상자 한 줄 = 검색 단계 하나 (처음 질문 + 꼬리 질문) */
export interface TurnHistoryEntry {
  question: string
  /** 몇 명 · 누구 (사람이 아닌 답은 결과 수 · 답 모양) */
  summary: string
  /** 맞는 결과가 없음 */
  empty: boolean
  /** 다시 연 기록의 이전 질문은 물은 시각이 저장되지 않아 null */
  askedAt: string | null
  /** 다시 연 기록의 이전 질문 — 결과가 저장되지 않아 고를 수 없음 */
  unavailable?: boolean
}

const NO_EARLIER_QUESTIONS: string[] = []

/** 다시 연 기록의 이전 질문 줄 요약 */
const EARLIER_TURN_SUMMARY = '이전 단계 결과는 저장되지 않아 다시 볼 수 없어요'

function summarizeSavedStep(step: ReplayStep): TurnHistoryEntry {
  return {
    question: step.question,
    askedAt: step.askedAt ?? null,
    summary: !step.replayable
      ? EARLIER_TURN_SUMMARY
      : step.resultCount == null
        ? '저장된 결과'
        : `저장 당시 ${step.resultCount}명`,
    empty: step.resultCount === 0,
    unavailable: !step.replayable,
  }
}

/** 그래프 응답 한 단계를 그리는 화면 (search 기능이 graph 기능을 직접 import하지 않게 페이지에서 넣어 줌) */
export interface GraphTurnProps extends GraphFollowUp {
  turn: SearchTurn
  totalLabel: string
  /** 질문 기록 상자: 이 세션의 단계들. 고르면 그 단계 탭으로 감 */
  turnHistory: {
    entries: TurnHistoryEntry[]
    current: number
    onPick: (index: number) => void
  }
  /** 있으면 그래프 검색창을 막고 이 안내를 보임 (이전 단계 탭: 서버는 마지막 단계에서만 이어 물을 수 있음) */
  askDisabledHint?: string
}

interface LiveSearchResultViewProps {
  session: SearchSessionEntry
  savedSelection?: { steps: ReplayStep[]; current: number }
  onPickSavedStep?: (step: number) => void
  failedReplaySteps?: ReadonlySet<number>
  /** 그래프 응답이면 그래프에 든 인물, 아니면 null */
  resolveGraph?: (turn: SearchTurn) => GraphTurnView | null
  /** 그래프 응답일 때 상단 본문에 그릴 화면 */
  GraphTurn?: ComponentType<GraphTurnProps>
}

interface FollowUpEndState {
  question: string
  guide?: string | null
  notFound?: NotFoundItem[] | null
}

const SHAPE_LABELS: Record<string, string> = {
  find: '인재 목록',
  top_n: '상위 순위',
  count: '인원 집계',
  aggregate: '통계 집계',
  group_count: '그룹별 집계',
  table: '표 결과',
  value: '단일 값',
}

function formatTotalBadge(response: SearchReadyResponse): string {
  const shapeType = response.shape?.type
  const isPeople = shapeType === 'find' || shapeType === 'top_n'
  if (response.total == null) {
    const shown = response.rows?.length ?? 0
    if (shown === 0) return '결과 많음'
    return isPeople ? `${shown}명 이상` : `${shown}건 이상`
  }
  return isPeople ? `결과 ${response.total}명` : `결과 ${response.total}건`
}

/** 질문 기록 상자에 보이는 이름 수 */
const NAMES_SHOWN = 3

/** 질문 기록 한 줄 요약 — 사람 답은 몇 명 · 누구, 아니면 결과 수 · 답 모양 */
function summarizeTurn(
  response: SearchReadyResponse,
): Omit<TurnHistoryEntry, 'question' | 'askedAt'> {
  const shapeType = response.shape?.type ?? 'find'
  const rows = response.rows ?? []
  const isPeople =
    shapeType === 'find' ||
    shapeType === 'top_n' ||
    (shapeType === 'table' && response.shape?.kind === 'person')
  if (!isPeople) {
    const label = Object.hasOwn(SHAPE_LABELS, shapeType) ? SHAPE_LABELS[shapeType] : shapeType
    return { summary: `${formatTotalBadge(response)} · ${label}`, empty: rows.length === 0 }
  }
  // 행 + 행에 없는 people (그래프처럼 둘을 합침). 행에 이름이 없으면(id만) people 요약에서 이름을 찾음
  const people = response.people ?? []
  const rowIds = new Set(rows.map(resolvePersonId).filter((id) => id !== '-'))
  const personRows = [...rows, ...people.filter((person) => !rowIds.has(resolvePersonId(person)))]
  const count = response.total ?? personRows.length
  if (count === 0) return { summary: '0명 · 맞는 사람이 없어요', empty: true }
  const namesById = new Map(
    people.map((person) => [resolvePersonId(person), resolvePersonName(person)]),
  )
  // 이름을 찾은 사람만 앞에서부터 세 명
  const names: string[] = []
  for (const row of personRows) {
    const rowName = resolvePersonName(row)
    const name = rowName === '-' ? namesById.get(resolvePersonId(row)) : rowName
    if (!name || name === '-') continue
    names.push(name)
    if (names.length === NAMES_SHOWN) break
  }
  const head = response.total == null ? `${count}명 이상` : `${count}명`
  const rest = Math.max(count - names.length, 0)
  const who = names.length > 0 ? ` · ${names.join(', ')}${rest > 0 ? ` 외 ${rest}명` : ''}` : ''
  return { summary: `${head}${who}`, empty: false }
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined) return '-'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return value.map(formatCell).join(', ')
  return JSON.stringify(value)
}

function resolvePersonName(row: Record<string, unknown>): string {
  if (typeof row.personName === 'string' && row.personName) return row.personName
  if (typeof row.name === 'string' && row.name) return row.name
  return '-'
}

function resolvePersonId(row: Record<string, unknown>): string {
  if (typeof row.personId === 'string' && row.personId) return row.personId
  if (typeof row.id === 'string' && row.id) return row.id
  return '-'
}

/**
 * 실제 POST /api/v1/search/questions 응답(status: ready)을 표시하는 화면.
 * 서버 appendFollowup 규약(마지막 단계 기준 저장)에 맞춰 이어 묻기는 항상 마지막 턴의 sessionId로 전송한다.
 * 서버가 새 historyId를 발급하거나 세션 만료 후 새 검색을 시작하면 해당 기록 경로로 이동해 1:1 정합성을 유지한다.
 */
export default function LiveSearchResultView({
  session,
  savedSelection,
  onPickSavedStep,
  failedReplaySteps,
  resolveGraph,
  GraphTurn,
}: LiveSearchResultViewProps) {
  const [selectedTurnIdx, setSelectedTurnIdx] = useState<number | null>(null)
  const [followUpText, setFollowUpText] = useState('')
  const [pending, setPending] = useState(false)
  const [endState, setEndState] = useState<FollowUpEndState | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [sessionExpired, setSessionExpired] = useState(false)
  // 그래프 화면에서 그래프에 안 뜬 결과 인물은 접어 두고 버튼으로 펼침 (한 화면에 그래프가 크게 보이게)
  const [rowsOpen, setRowsOpen] = useState(false)
  const supplementId = useId()
  const controllerRef = useRef<AbortController | null>(null)

  const navigate = useNavigate()
  const appendTurn = useSearchSessionStore((state) => state.appendTurn)
  const moveSessionKey = useSearchSessionStore((state) => state.moveSessionKey)
  const upsertServerRecord = useHistoryStore((state) => state.upsertServerRecord)

  useEffect(() => {
    return () => {
      controllerRef.current?.abort()
    }
  }, [])

  const lastIdx = session.turns.length - 1
  const activeIdx =
    selectedTurnIdx !== null && selectedTurnIdx < session.turns.length ? selectedTurnIdx : lastIdx
  const currentTurn = session.turns[activeIdx]
  const latestTurn = session.turns[lastIdx]
  const viewingEarlierTurn = activeIdx < lastIdx || savedSelection !== undefined
  const response = currentTurn.response
  const shapeType = response.shape?.type ?? 'find'
  const shapeLabel = Object.hasOwn(SHAPE_LABELS, shapeType) ? SHAPE_LABELS[shapeType] : shapeType
  const rows = response.rows ?? []
  const notes = response.notes ?? []
  const followUps = response.followUps ?? []
  const totalLabel = formatTotalBadge(response)
  // 다시 연 기록: 결과 없이 질문만 남은 이전 단계들이 turns 앞에 옴 (단계 번호 · 질문 기록 상자 줄 번호가 이만큼 밀림)
  const earlierQuestions = session.earlierQuestions ?? NO_EARLIER_QUESTIONS
  const earlierCount = earlierQuestions.length
  const turnHistoryEntries = useMemo<TurnHistoryEntry[]>(() => {
    if (savedSelection) return savedSelection.steps.map(summarizeSavedStep)
    return [
      ...earlierQuestions.map((question, index) => {
        const saved = session.earlierSteps?.[index]
        return saved
          ? summarizeSavedStep(
              failedReplaySteps?.has(saved.step) ? { ...saved, replayable: false } : saved,
            )
          : {
              question,
              askedAt: null,
              summary: EARLIER_TURN_SUMMARY,
              empty: true,
              unavailable: true,
            }
      }),
      ...session.turns.map((turn, index) => ({
        question: turn.question || '이전 질문',
        askedAt: earlierCount > 0 && index === 0 && !session.earlierSteps ? null : turn.askedAt,
        ...summarizeTurn(turn.response),
      })),
    ]
  }, [
    earlierQuestions,
    earlierCount,
    savedSelection,
    failedReplaySteps,
    session.earlierSteps,
    session.turns,
  ])
  const activeHistoryIndex = savedSelection
    ? savedSelection.steps.findIndex((step) => step.step === savedSelection.current)
    : earlierCount + activeIdx
  const followUpHint = `마지막 단계(${turnHistoryEntries.length}단계)에서 이어서 물어보세요`
  const graphView = useMemo(
    () => (resolveGraph && GraphTurn ? resolveGraph(currentTurn) : null),
    [resolveGraph, GraphTurn, currentTurn],
  )
  const displayedRows =
    graphView && shapeType === 'find'
      ? rows.filter((row) => !graphView.personIds.has(resolvePersonId(row)))
      : rows
  // 그래프 화면: 아래에는 그래프에 안 뜬 결과 인물만 버튼으로. 이어 묻기는 그래프 안 검색창 하나로 (검색 이어 묻기로 기록에 저장)
  // 그래프 화면: 순위 값(top_n)·표 값은 답 자체라 바로 보이고, 그래프에 안 뜬 결과 인물(find)만 버튼으로 접음
  const showSupplementalRows = !graphView || displayedRows.length > 0
  const showFollowUpForm = !graphView
  const showFollowUps = showFollowUpForm && !viewingEarlierTurn && followUps.length > 0
  const supplementToggle =
    graphView && shapeType === 'find' && displayedRows.length > 0
      ? `그래프에 없는 결과 ${displayedRows.length}명 보기`
      : null

  const submitFollowUp = async (rawQuestion: string, resetSession = false) => {
    if (pending || viewingEarlierTurn) return
    const parsed = questionTextSchema.safeParse(rawQuestion)
    if (!parsed.success) return

    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    const { sessionVersion } = useAuthStore.getState()

    setPending(true)
    setEndState(null)
    setErrorMessage(null)

    try {
      // 서버는 기록의 마지막 단계에서 이어 물을 때만 저장하므로 항상 latestTurn의 sessionId를 보냄
      const result = await sendSearchQuestion(
        {
          question: parsed.data,
          previousSessionId: resetSession ? null : latestTurn.response.sessionId,
        },
        controller.signal,
      )

      if (controller.signal.aborted || useAuthStore.getState().sessionVersion !== sessionVersion) {
        return
      }

      if (result.status === 'end') {
        setEndState({
          question: parsed.data,
          guide: result.guide,
          notFound: result.notFound,
        })
        return
      }

      const returnedHistoryId = result.historyId ?? null

      // 1) 세션 만료 후 새 검색이거나, 서버가 Redis 연결 만료 등으로 새 기록 ID를 발급한 경우 새 주소로 이동
      if (
        resetSession ||
        (session.historyId && returnedHistoryId && returnedHistoryId !== session.historyId)
      ) {
        const nextPath = commitInitialSearchResult(parsed.data, result, sessionVersion)
        if (!nextPath) return
        setFollowUpText('')
        setSessionExpired(false)
        void navigate(nextPath)
        return
      }

      const now = new Date().toISOString()
      const nextTurn = {
        question: parsed.data,
        askedAt: now,
        response: result,
      }
      // 다시 열기(reopen)로만 채워진 세션이라면 seedEntry로 첫 턴을 유지하되, 삭제된 기록은 스토어가 무시함
      const applied = appendTurn(session.key, nextTurn, sessionVersion, session)
      if (!applied) return

      setSelectedTurnIdx(null)
      setFollowUpText('')
      setSessionExpired(false)

      // 2) 임시 세션(historyId 없음)에서 이어 물었는데 실제 historyId가 발급된 경우 키와 URL을 승격
      //    (서버는 첫 턴 기록이 없었으므로 이번 질문(parsed.data)으로 새 기록을 생성함)
      if (!session.historyId && returnedHistoryId) {
        upsertServerRecord(
          {
            id: returnedHistoryId,
            title: parsed.data,
            question: parsed.data,
            pinned: false,
            resultCount: result.total ?? undefined,
            askedAt: now,
            updatedAt: now,
          },
          sessionVersion,
        )
        if (moveSessionKey(session.key, returnedHistoryId, sessionVersion)) {
          void navigate(searchResultPath(returnedHistoryId), { replace: true })
        }
        return
      }

      // 3) 기존 기록에 정상 이어붙은 경우에만 사이드바 기록 갱신 (detached로 historyId가 없으면 기존 기록을 덮지 않음)
      if (returnedHistoryId) {
        const firstQuestion =
          session.earlierQuestions?.[0] || session.turns[0].question || parsed.data
        upsertServerRecord(
          {
            id: returnedHistoryId,
            title: firstQuestion,
            question: firstQuestion,
            pinned: false,
            resultCount: result.total ?? undefined,
            askedAt: session.earlierSteps?.[0]?.askedAt ?? session.turns[0].askedAt,
            updatedAt: now,
          },
          sessionVersion,
        )
      }
    } catch (error) {
      if (
        isCancel(error) ||
        controller.signal.aborted ||
        useAuthStore.getState().sessionVersion !== sessionVersion
      ) {
        return
      }
      const code = getApiErrorCode(error)
      if (code === 'SEARCH4001' || code === 'SEARCH4041') {
        setSessionExpired(true)
        setErrorMessage(
          '이전 검색 세션이 만료되어 이어 물을 수 없어요. 새 검색으로 다시 물어보세요.',
        )
      } else {
        setErrorMessage(
          getApiErrorMessage(error) ?? '검색 중 오류가 발생했어요. 잠시 뒤 다시 시도해 주세요.',
        )
      }
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null
      }
      if (useAuthStore.getState().sessionVersion === sessionVersion) {
        setPending(false)
      }
    }
  }

  /** 그래프 안 검색창: 아래 입력창과 같은 검색 이어 묻기 (마지막 단계에 이어서 질문 기록에 저장, 답은 새 단계 탭) */
  const askFromGraph = (question: string) => {
    // 이전 단계 탭에서는 보고 있는 그래프와 서버가 이어 붙일 마지막 단계가 달라서 막음
    if (viewingEarlierTurn || pending || !questionTextSchema.safeParse(question).success)
      return false
    void submitFollowUp(question, sessionExpired)
    return true
  }

  /** 단계 탭 · 질문 기록 상자에서 단계 고르기 (답을 기다리는 중에는 안 바뀜) */
  const pickTurn = (index: number) => {
    if (pending) return
    setSelectedTurnIdx(index)
    setEndState(null)
    setErrorMessage(null)
  }

  const pickHistoryEntry = (index: number) => {
    if (pending || turnHistoryEntries[index]?.unavailable || index === activeHistoryIndex) return
    if (savedSelection) {
      const step = savedSelection.steps[index]
      if (step) onPickSavedStep?.(step.step)
    } else if (index < earlierCount) {
      const step = session.earlierSteps?.[index]
      if (step) onPickSavedStep?.(step.step)
    } else {
      pickTurn(index - earlierCount)
    }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void submitFollowUp(followUpText, sessionExpired)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    void submitFollowUp(followUpText, sessionExpired)
  }

  const columns =
    response.columns && response.columns.length > 0
      ? response.columns
      : rows.length > 0
        ? Object.keys(rows[0])
        : []

  return (
    <div
      className={
        // 그래프 화면은 한 화면에 맞춤: 그래프가 남는 높이를 다 쓰고 나머지 줄(탭 · 안내 · 보조 목록 · 입력창)은 제 높이만.
        // 창이 낮아 그래프 줄 최소 400px(SearchResultView)이 안 들어갈 때만 바깥이 스크롤됨
        graphView
          ? 'flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-6 py-3 *:shrink-0'
          : 'flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-8 py-6'
      }
    >
      {/* 상단 질문 헤더 (그래프 뷰가 없을 때만 표시 — 그래프 뷰는 자체 ResultHeader를 표시) */}
      {!graphView && (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-title-page text-primary">{currentTurn.question || '검색 결과'}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-brand-subtle px-3 py-1 text-label-strong text-brand">
              {formatTotalBadge(response)}
            </span>
            <span className="rounded-full bg-subtle px-3 py-1 text-label-nav text-secondary">
              {shapeLabel}
            </span>
            {turnHistoryEntries.length > 1 && (
              <span className="text-body-medium text-placeholder">
                총 {turnHistoryEntries.length}단계 질의 중 {activeHistoryIndex + 1}
                단계 표시
              </span>
            )}
          </div>
        </div>
      )}

      {/* 다단계 이어 묻기 탭 — 그래프 화면은 그래프 안 질문 기록 상자로 단계를 고름 */}
      {!graphView && turnHistoryEntries.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {turnHistoryEntries.map((entry, index) => (
            <button
              key={`${index}:${entry.question}`}
              type="button"
              aria-current={index === activeHistoryIndex || undefined}
              disabled={pending || entry.unavailable}
              title={entry.unavailable ? entry.summary : undefined}
              onClick={() => pickHistoryEntry(index)}
              className={
                index === activeHistoryIndex
                  ? 'rounded-full bg-brand-subtle px-3 py-1 text-label-strong text-brand'
                  : 'rounded-full border border-subtle bg-surface px-3 py-1 text-label-nav text-secondary enabled:hover:text-primary disabled:text-placeholder'
              }
            >
              {index + 1}. {entry.question}
            </button>
          ))}
        </div>
      )}

      {/* 에이전트 해석 안내(notes) */}
      {notes.length > 0 && (
        <div
          className={
            graphView
              ? 'flex flex-col gap-0.5 rounded-xl border border-subtle bg-subtle px-4 py-2 text-body-medium text-secondary'
              : 'flex flex-col gap-1 rounded-xl border border-subtle bg-subtle px-4 py-3 text-body-medium text-secondary'
          }
        >
          {notes.map((note, idx) => (
            <p key={`${idx}-${note}`}>{note}</p>
          ))}
        </div>
      )}

      {/* 관계 그래프 결과 본문 */}
      {graphView && GraphTurn && (
        <div className="flex flex-1 shrink! flex-col max-[60rem]:flex-none max-[60rem]:shrink-0!">
          <GraphTurn
            // 단계마다 그래프 탐색 상태를 새로
            key={`${session.key}:${currentTurn.response.sessionId}`}
            turn={currentTurn}
            totalLabel={totalLabel}
            onAsk={askFromGraph}
            asking={pending}
            turnHistory={{
              entries: turnHistoryEntries,
              current: activeHistoryIndex,
              onPick: pickHistoryEntry,
            }}
            askDisabledHint={viewingEarlierTurn ? followUpHint : undefined}
          />
        </div>
      )}

      {/* 결과 본문 (비그래프 응답이거나 top_n 순위 값 · 표 · 그래프에 누락된 행 등 보조 데이터가 있을 때 표시) */}
      {/* 그래프 화면: 보조 목록 펼치기 버튼을 목록 앞에 둬서, 펼친 뒤 Tab으로 바로 목록에 들어감 */}
      {supplementToggle && (
        <button
          type="button"
          aria-expanded={rowsOpen}
          aria-controls={supplementId}
          onClick={() => setRowsOpen((open) => !open)}
          className="self-start rounded-full border border-subtle bg-surface px-3 py-1 text-body-medium text-secondary transition-colors hover:border-strong hover:text-primary"
        >
          {rowsOpen ? '접기' : supplementToggle}
        </button>
      )}

      {showSupplementalRows && (
        // 그래프 아래 보조 목록은 펼쳤을 때도 높이를 묶고 안에서 스크롤 (그래프를 밀어내지 않게).
        // 안에 누를 것이 없어서 키보드로도 스크롤하게 탭 순서에 넣음
        <section
          id={supplementId}
          hidden={Boolean(supplementToggle) && !rowsOpen}
          tabIndex={graphView ? 0 : undefined}
          aria-label={
            graphView
              ? (supplementToggle ?? (shapeType === 'top_n' ? '상위 순위 기준 값' : '표 결과'))
              : undefined
          }
          className={
            // 자식이 줄어들면 안쪽 표 래퍼가 세로 스크롤을 맡아 포커스(section)와 어긋남 — 세로 스크롤은 section이
            graphView
              ? 'flex max-h-44 flex-col gap-3 overflow-auto *:shrink-0'
              : 'flex flex-col gap-3'
          }
        >
          {graphView && shapeType === 'top_n' && (
            <h2 className="text-label-strong text-secondary">상위 순위 기준 값</h2>
          )}
          {graphView && shapeType === 'find' && displayedRows.length > 0 && (
            <h2 className="text-label-strong text-secondary">그래프에 표시되지 않은 결과</h2>
          )}
          {displayedRows.length === 0 ? (
            <div className="rounded-xl border border-subtle bg-surface px-6 py-10 text-center text-body-lead text-placeholder">
              조건에 맞는 결과가 없어요.
            </div>
          ) : shapeType === 'find' || shapeType === 'top_n' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {displayedRows.map((row, idx) => {
                const personId = resolvePersonId(row)
                const personName = resolvePersonName(row)
                const metricValue = shapeType === 'top_n' ? row.value : undefined
                return (
                  <div
                    key={`${personId}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-subtle bg-surface px-4 py-3.5"
                  >
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-label-strong text-primary">{personName}</span>
                      <span className="text-label-nav text-placeholder">{personId}</span>
                    </div>
                    {metricValue !== undefined && metricValue !== null && (
                      <span className="shrink-0 rounded-full bg-subtle px-2.5 py-0.5 text-label-strong text-secondary">
                        {formatCell(metricValue)}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          ) : shapeType === 'count' || shapeType === 'aggregate' || shapeType === 'value' ? (
            <div className="flex flex-wrap gap-4 rounded-xl border border-subtle bg-surface px-6 py-5">
              {columns.map((col) => (
                <div key={col} className="flex flex-col gap-1">
                  <span className="text-label-nav text-placeholder">{col}</span>
                  <span className="text-title-page text-primary">
                    {formatCell(displayedRows[0][col])}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-subtle bg-surface">
              <table className="w-full border-collapse text-left text-body-medium">
                <thead>
                  <tr className="border-b border-subtle bg-subtle text-label-strong text-secondary">
                    {columns.map((col) => (
                      <th key={col} className="px-4 py-2.5 whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {displayedRows.map((row, rowIdx) => (
                    <tr key={rowIdx} className="border-b border-subtle last:border-b-0">
                      {columns.map((col) => (
                        <td key={col} className="px-4 py-2.5 text-primary">
                          {formatCell(row[col])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* 추천 후속 질문 (검색 이어 묻기라 그래프 화면에는 안 보임) */}
      {showFollowUps && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-label-nav text-placeholder">추천 후속 질문</span>
          {followUps.map((item) => (
            <button
              key={item}
              type="button"
              disabled={pending}
              onClick={() => void submitFollowUp(item, sessionExpired)}
              className="rounded-full border border-subtle bg-surface px-3 py-1 text-body-medium text-secondary transition-colors hover:border-strong hover:text-primary disabled:opacity-50"
            >
              {item}
            </button>
          ))}
        </div>
      )}

      {/* 후속 질문 end / 오류 안내 */}
      {endState && (
        <SearchEndNotice
          question={endState.question}
          guide={endState.guide}
          notFound={endState.notFound}
        />
      )}
      {errorMessage && (
        <p
          role="alert"
          className="rounded-xl border border-subtle bg-brand-subtle px-4 py-3 text-body-medium text-brand"
        >
          {errorMessage}
        </p>
      )}

      {/* 검색 이어 묻기 입력창 — 그래프 화면에서는 버튼으로 펼침 (그래프 안 입력창은 관계 질의, 새 질문은 사이드바 '새 질문') */}
      {showFollowUpForm && (
        <form
          onSubmit={onSubmit}
          className="mt-auto flex flex-col gap-1.5 rounded-composer border border-subtle bg-surface px-4 py-3 shadow-composer focus-within:border-strong"
        >
          {viewingEarlierTurn && <p className="text-label-nav text-placeholder">{followUpHint}</p>}
          <div className="flex items-end gap-3">
            <textarea
              rows={1}
              maxLength={QUESTION_MAX}
              disabled={pending || viewingEarlierTurn}
              aria-label="결과에서 이어서 질문하기"
              placeholder={
                sessionExpired
                  ? '세션이 만료되었어요. 새 질문을 입력하면 새 검색으로 시작합니다.'
                  : viewingEarlierTurn
                    ? followUpHint
                    : '이 결과에서 이어서 물어보세요. 예: 이 중 PM 맡은 사람'
              }
              value={followUpText}
              onChange={(event) => {
                setFollowUpText(event.target.value)
                // 검색 안내는 다음 질문을 보낼 때까지 둠 (안내를 보면서 표현을 고쳐 쓰게)
                if (errorMessage) setErrorMessage(null)
              }}
              onKeyDown={onKeyDown}
              className="w-full resize-none bg-transparent py-1.5 text-body-input text-primary outline-none placeholder:text-placeholder disabled:opacity-60"
            />
            <SendButton
              enabled={
                !pending &&
                !viewingEarlierTurn &&
                questionTextSchema.safeParse(followUpText).success
              }
              pending={pending}
            />
          </div>
        </form>
      )}
    </div>
  )
}
