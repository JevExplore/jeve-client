import { useCallback, useEffect, useRef, useState } from 'react'
import { isCancel } from 'axios'
import { useNavigate, useNavigation } from 'react-router'

import { getApiErrorMessage } from '@/api/response'
import { sendSearchQuestion, type NotFoundItem, type SearchReadyResponse } from '@/api/search'
import { useAuthStore } from '@/common/stores/auth-store'
import { useHistoryStore } from '@/features/history'
import { searchResultPath } from '@/router/paths'

import { questionTextSchema } from '../schemas'
import { useSearchSessionStore } from '../stores/search-session-store'

export interface SearchEndFeedback {
  question: string
  reason?: string | null
  guide?: string | null
  notFound?: NotFoundItem[] | null
}

/**
 * 새 검색(ready) 결과를 세션 스토어와 질문 기록 스토어에 반영하고 결과 경로를 돌려준다.
 * 요청 시작 시점의 sessionVersion과 다르면(로그아웃·계정 전환) 아무것도 쓰지 않고 null을 반환한다.
 */
export function commitInitialSearchResult(
  question: string,
  result: SearchReadyResponse,
  expectedSessionVersion: number,
): string | null {
  if (useAuthStore.getState().sessionVersion !== expectedSessionVersion) return null

  const now = new Date().toISOString()
  const historyId = result.historyId ?? null
  const sessionKey = historyId ?? `session-${result.sessionId}`

  useSearchSessionStore
    .getState()
    .setInitialTurn(
      sessionKey,
      historyId,
      { question, askedAt: now, response: result },
      expectedSessionVersion,
    )

  if (historyId) {
    useHistoryStore.getState().upsertServerRecord(
      {
        id: historyId,
        title: question,
        question,
        pinned: false,
        resultCount: result.total ?? undefined,
        askedAt: now,
        updatedAt: now,
      },
      expectedSessionVersion,
    )
  }

  return searchResultPath(sessionKey)
}

/**
 * 질문하기 — POST /api/v1/search/questions 호출 후
 * - ready: 서버가 내려준 historyId로 기록 동기화 및 결과 화면 이동 (기록 저장 실패로 historyId가 없어도 임시 세션 키로 결과 표시)
 * - end: 입력을 유지하고 못 찾은 표현(notFound)과 안내(guide)를 화면에 표시
 */
export function useAskQuestion() {
  const navigate = useNavigate()
  const nextLocationKey = useNavigation().location?.key

  const [pending, setPending] = useState(false)
  const [endState, setEndState] = useState<SearchEndFeedback | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (nextLocationKey) {
      controllerRef.current?.abort()
    }
  }, [nextLocationKey])

  useEffect(() => {
    return () => {
      controllerRef.current?.abort()
    }
  }, [])

  // 검색 안내(endState)는 다음 질문을 보낼 때까지 둠 — 안내를 보면서 표현을 고쳐 쓰게
  const clearError = useCallback(() => setErrorMessage(null), [])

  const ask = useCallback(
    async (text: string): Promise<boolean> => {
      if (pending || nextLocationKey) return false
      const parsed = questionTextSchema.safeParse(text)
      if (!parsed.success) return false

      controllerRef.current?.abort()
      const controller = new AbortController()
      controllerRef.current = controller
      const { sessionVersion } = useAuthStore.getState()

      setPending(true)
      setEndState(null)
      setErrorMessage(null)

      try {
        const result = await sendSearchQuestion(
          { question: parsed.data, previousSessionId: null },
          controller.signal,
        )

        if (
          controller.signal.aborted ||
          useAuthStore.getState().sessionVersion !== sessionVersion
        ) {
          return false
        }

        if (result.status === 'end') {
          setEndState({
            question: parsed.data,
            reason: result.reason,
            guide: result.guide,
            notFound: result.notFound,
          })
          return false
        }

        const nextPath = commitInitialSearchResult(parsed.data, result, sessionVersion)
        if (!nextPath) return false
        void navigate(nextPath)
        return true
      } catch (error) {
        if (
          isCancel(error) ||
          controller.signal.aborted ||
          useAuthStore.getState().sessionVersion !== sessionVersion
        ) {
          return false
        }
        setErrorMessage(
          getApiErrorMessage(error) ?? '검색 요청에 실패했어요. 잠시 뒤 다시 시도해 주세요.',
        )
        return false
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null
        }
        if (useAuthStore.getState().sessionVersion === sessionVersion) {
          setPending(false)
        }
      }
    },
    [pending, nextLocationKey, navigate],
  )

  return { ask, pending, endState, errorMessage, clearError }
}
