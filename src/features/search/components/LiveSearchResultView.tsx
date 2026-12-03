import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { isCancel } from 'axios'
import { useNavigate } from 'react-router'

import { getApiErrorCode, getApiErrorMessage } from '@/api/response'
import { sendSearchQuestion, type NotFoundItem, type SearchReadyResponse } from '@/api/search'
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

export interface GraphTurnView {
  personIds: ReadonlySet<string>
  node: ReactNode
}

interface LiveSearchResultViewProps {
  session: SearchSessionEntry
  /** 그래프 응답일 때 상단 본문으로 렌더링할 관계 그래프 뷰를 생성 */
  resolveGraph?: (sessionKey: string, turn: SearchTurn, totalLabel: string) => GraphTurnView | null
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
export default function LiveSearchResultView({ session, resolveGraph }: LiveSearchResultViewProps) {
  const [selectedTurnIdx, setSelectedTurnIdx] = useState<number | null>(null)
  const [followUpText, setFollowUpText] = useState('')
  const [pending, setPending] = useState(false)
  const [endState, setEndState] = useState<FollowUpEndState | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [sessionExpired, setSessionExpired] = useState(false)
  // 그래프 화면의 보조 목록(그래프 밖 결과 · 순위 값 · 표)은 접어 두고 버튼으로 펼침 (한 화면에 그래프가 크게 보이게)
  const [rowsOpen, setRowsOpen] = useState(false)
  // 그래프 화면의 검색 이어 묻기(질문 기록에 단계로 저장, server /search/questions)는 기본으로 접어 둠.
  // 그래프 안 '이 결과에서 더 찾기'(/graph/query)는 기록에 안 남아서 이 경로를 아예 없애면 기록 · 다시 열기 흐름이 끊김
  const [searchFollowUpOpen, setSearchFollowUpOpen] = useState(false)
  const supplementId = useId()
  const followUpFormId = useId()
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
  const viewingEarlierTurn = activeIdx < lastIdx
  const response = currentTurn.response
  const shapeType = response.shape?.type ?? 'find'
  const shapeLabel = Object.hasOwn(SHAPE_LABELS, shapeType) ? SHAPE_LABELS[shapeType] : shapeType
  const rows = response.rows ?? []
  const notes = response.notes ?? []
  const followUps = response.followUps ?? []
  const totalLabel = formatTotalBadge(response)
  const graphView = useMemo(
    () => (resolveGraph ? resolveGraph(session.key, currentTurn, totalLabel) : null),
    [resolveGraph, session.key, currentTurn, totalLabel],
  )
  const displayedRows =
    graphView && shapeType === 'find'
      ? rows.filter((row) => !graphView.personIds.has(resolvePersonId(row)))
      : rows
  const showSupplementalRows = !graphView || displayedRows.length > 0
  const showFollowUpForm = !graphView || searchFollowUpOpen
  const showFollowUps = showFollowUpForm && !viewingEarlierTurn && followUps.length > 0
  const supplementToggle =
    graphView && displayedRows.length > 0
      ? shapeType === 'find'
        ? `그래프에 없는 결과 ${displayedRows.length}명 보기`
        : shapeType === 'top_n'
          ? '순위 기준 값 보기'
          : '표로 보기'
      : null

  const submitFollowUp = async (rawQuestion: string, resetSession = false) => {
    if (pending) return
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
        const firstQuestion = session.turns[0].question || parsed.data
        upsertServerRecord(
          {
            id: returnedHistoryId,
            title: firstQuestion,
            question: firstQuestion,
            pinned: false,
            resultCount: result.total ?? undefined,
            askedAt: session.turns[0].askedAt,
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
            {session.turns.length > 1 && (
              <span className="text-body-medium text-placeholder">
                총 {session.turns.length}단계 질의 중 {activeIdx + 1}단계 표시
              </span>
            )}
          </div>
        </div>
      )}

      {/* 다단계 이어 묻기 탭 */}
      {session.turns.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {session.turns.map((turn, idx) => (
            <button
              key={`${turn.response.sessionId}-${idx}`}
              type="button"
              disabled={pending}
              onClick={() => {
                setSelectedTurnIdx(idx)
                setEndState(null)
                setErrorMessage(null)
              }}
              className={
                idx === activeIdx
                  ? 'rounded-full bg-brand-subtle px-3 py-1 text-label-strong text-brand disabled:opacity-60'
                  : 'rounded-full border border-subtle bg-surface px-3 py-1 text-label-nav text-secondary hover:text-primary disabled:opacity-60'
              }
            >
              {idx + 1}. {turn.question || '이전 질문'}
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
      {graphView && (
        <div className="flex flex-1 shrink! flex-col max-[60rem]:flex-none max-[60rem]:shrink-0!">
          {graphView.node}
        </div>
      )}

      {/* 결과 본문 (비그래프 응답이거나 top_n 순위 값 · 표 · 그래프에 누락된 행 등 보조 데이터가 있을 때 표시) */}
      {/* 그래프 화면: 보조 목록 펼치기 버튼을 목록 앞에 둬서, 펼친 뒤 Tab으로 바로 목록에 들어감 */}
      {graphView && (
        <div className="flex flex-wrap items-center gap-2">
          {supplementToggle && (
            <button
              type="button"
              aria-expanded={rowsOpen}
              aria-controls={supplementId}
              onClick={() => setRowsOpen((open) => !open)}
              className="rounded-full border border-subtle bg-surface px-3 py-1 text-body-medium text-secondary transition-colors hover:border-strong hover:text-primary"
            >
              {rowsOpen ? '접기' : supplementToggle}
            </button>
          )}
          <button
            type="button"
            aria-expanded={searchFollowUpOpen}
            aria-controls={followUpFormId}
            onClick={() => setSearchFollowUpOpen((open) => !open)}
            className="rounded-full border border-subtle bg-surface px-3 py-1 text-body-medium text-secondary transition-colors hover:border-strong hover:text-primary"
          >
            {searchFollowUpOpen ? '이어 묻기 접기' : '이 검색에 이어 묻기 (기록에 저장)'}
          </button>
        </div>
      )}

      {showSupplementalRows && (
        // 그래프 아래 보조 목록은 펼쳤을 때도 높이를 묶고 안에서 스크롤 (그래프를 밀어내지 않게).
        // 안에 누를 것이 없어서 키보드로도 스크롤하게 탭 순서에 넣음
        <section
          id={supplementId}
          hidden={Boolean(graphView) && !rowsOpen}
          tabIndex={graphView ? 0 : undefined}
          aria-label={supplementToggle ?? undefined}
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
          id={followUpFormId}
          onSubmit={onSubmit}
          className="mt-auto flex flex-col gap-1.5 rounded-composer border border-subtle bg-surface px-4 py-3 shadow-composer focus-within:border-strong"
        >
          {viewingEarlierTurn && !sessionExpired && (
            <p className="text-label-nav text-placeholder">
              이전 단계를 보고 있어요. 이어 묻기는 마지막 결과({lastIdx + 1}단계)에 이어집니다.
            </p>
          )}
          <div className="flex items-end gap-3">
            <textarea
              // 그래프 화면에서 버튼으로 펼쳤을 때 바로 입력
              autoFocus={Boolean(graphView)}
              rows={1}
              maxLength={QUESTION_MAX}
              disabled={pending}
              aria-label="결과에서 이어서 질문하기"
              placeholder={
                sessionExpired
                  ? '세션이 만료되었어요. 새 질문을 입력하면 새 검색으로 시작합니다.'
                  : viewingEarlierTurn
                    ? '마지막 결과에 이어서 검색해 보세요. 예: 이 중 PM 맡은 사람'
                    : graphView
                      ? '이 검색에 이어서 물어보세요 (질문 기록에 저장). 예: 이 중 PM은 몇 명?'
                      : '이 결과에서 이어서 물어보세요. 예: 이 중 PM 맡은 사람'
              }
              value={followUpText}
              onChange={(event) => {
                setFollowUpText(event.target.value)
                if (endState) setEndState(null)
                if (errorMessage) setErrorMessage(null)
              }}
              onKeyDown={onKeyDown}
              className="w-full resize-none bg-transparent py-1.5 text-body-input text-primary outline-none placeholder:text-placeholder disabled:opacity-60"
            />
            <SendButton
              enabled={!pending && questionTextSchema.safeParse(followUpText).success}
              pending={pending}
            />
          </div>
        </form>
      )}
    </div>
  )
}
