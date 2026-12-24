import { useEffect, useRef, useState } from 'react'
import { isCancel } from 'axios'
import { useNavigate } from 'react-router'

import { getApiErrorCode, getApiErrorMessage } from '@/api/response'
import {
  refineSearch,
  sendSearchQuestion,
  type RefineChange,
  type SearchApiResponse,
} from '@/api/search'
import { useAuthStore } from '@/common/stores/auth-store'
import { useHistoryStore } from '@/features/history'
import { searchResultPath } from '@/router/paths'

import { questionTextSchema } from '../schemas'
import {
  useSearchSessionStore,
  type SearchSessionEntry,
  type SearchTurn,
} from '../stores/search-session-store'
import { commitInitialSearchResult, type SearchEndFeedback } from './useAskQuestion'

interface UseFollowUpOptions {
  session: SearchSessionEntry
  /** 이어 물을 결과 */
  from: SearchTurn
  /** 이어 물을 세션이 그 결과의 처음 세션과 다르면 (기간을 골라 다시 연 결과를 보는 중) */
  sessionId?: string
  /** 답이 이 검색의 새 단계로 붙은 뒤 */
  onAnswer: (turn: SearchTurn) => void
}

/**
 * 결과에서 이어 묻기 · 버튼으로 다시 검색.
 * 답은 세션 스토어와 사이드바 기록에 반영하고, 서버가 다른 기록에 저장했으면(세션이 끝난 뒤 새 검색, 연결 만료) 그 기록 주소로 이동한다.
 */
export function useFollowUp({ session, from, sessionId, onAnswer }: UseFollowUpOptions) {
  const [pending, setPending] = useState(false)
  const [endState, setEndState] = useState<SearchEndFeedback | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  /** 이어 물을 수 없게 된 결과의 세션 (서버에서 만료) */
  const [expiredId, setExpiredId] = useState<string | null>(null)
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

  const fromId = from.response.sessionId
  const expired = expiredId === fromId

  /** asked는 서버가 질문 이름을 안 줬을 때 화면에 쓸 질문. fresh면 이어 묻지 않고 새 검색 */
  const run = async (
    asked: string,
    search: (signal: AbortSignal) => Promise<SearchApiResponse>,
    fresh: boolean,
  ) => {
    if (pending) return

    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    const { sessionVersion } = useAuthStore.getState()

    setPending(true)
    setEndState(null)
    setErrorMessage(null)

    try {
      const result = await search(controller.signal)

      if (controller.signal.aborted || useAuthStore.getState().sessionVersion !== sessionVersion) {
        return
      }

      if (result.status === 'end') {
        setEndState({
          question: asked,
          reason: result.reason,
          guide: result.guide,
          notFound: result.notFound,
        })
        return
      }

      const question = result.question ?? asked
      const returnedHistoryId = result.historyId ?? null

      // 1) 세션 만료 후 새 검색이거나, 서버가 Redis 연결 만료 등으로 새 기록 ID를 발급한 경우 새 주소로 이동
      if (
        fresh ||
        (session.historyId && returnedHistoryId && returnedHistoryId !== session.historyId)
      ) {
        const nextPath = commitInitialSearchResult(question, result, sessionVersion)
        if (nextPath) void navigate(nextPath)
        return
      }

      const now = new Date().toISOString()
      const turn: SearchTurn = { question, askedAt: now, response: result, after: fromId }
      // 다시 열기(reopen)로만 채워진 세션이라면 seedEntry로 첫 턴을 유지하되, 삭제된 기록은 스토어가 무시함
      if (!appendTurn(session.key, turn, sessionVersion, session)) return
      onAnswer(turn)

      // 2) 임시 세션(historyId 없음)에서 이어 물었는데 실제 historyId가 발급된 경우 키와 URL을 승격
      //    (서버는 첫 턴 기록이 없었으므로 이번 질문으로 새 기록을 생성함)
      if (!session.historyId && returnedHistoryId) {
        upsertServerRecord(
          {
            id: returnedHistoryId,
            title: question,
            question,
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
        const first = session.steps?.[0] ?? session.turns[0]
        const firstQuestion = first.question || question
        upsertServerRecord(
          {
            id: returnedHistoryId,
            title: firstQuestion,
            question: firstQuestion,
            pinned: false,
            resultCount: result.total ?? undefined,
            askedAt: first.askedAt ?? session.turns[0].askedAt,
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
        setExpiredId(fromId)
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

  /** 이어 묻기. 세션이 끝났으면 새 검색으로 보냄 */
  const ask = async (text: string) => {
    const parsed = questionTextSchema.safeParse(text)
    if (!parsed.success) return
    const question = parsed.data
    const previousSessionId = expired ? null : (sessionId ?? fromId)
    await run(
      question,
      (signal) => sendSearchQuestion({ question, previousSessionId }, signal),
      expired,
    )
  }

  /** 결과가 준 버튼 하나로 다시 검색. 이어 물은 것과 같게 다음 단계로 붙음 */
  const refine = (change: RefineChange, asked: string) =>
    run(asked, (signal) => refineSearch({ sessionId: fromId, ...change }, signal), false)

  /** 다른 단계를 고르면 앞 단계의 안내는 지움 */
  const clear = () => {
    setEndState(null)
    setErrorMessage(null)
  }

  return {
    ask,
    refine,
    pending,
    endState,
    errorMessage,
    expired,
    clear,
    clearError: () => setErrorMessage(null),
  }
}
