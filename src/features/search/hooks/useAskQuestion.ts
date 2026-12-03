import { useCallback, useEffect, useRef, useState } from 'react'
import { isCancel } from 'axios'
import { useNavigate } from 'react-router'

import { getApiErrorMessage } from '@/api/response'
import { sendSearchQuestion, type NotFoundItem } from '@/api/search'
import { useHistoryStore } from '@/features/history'
import { searchResultPath } from '@/router/paths'

import { questionTextSchema } from '../schemas'
import { useSearchSessionStore } from '../stores/search-session-store'

export interface SearchEndFeedback {
  question: string
  guide?: string | null
  notFound?: NotFoundItem[] | null
}

/**
 * 질문하기 — POST /api/v1/search/questions 호출 후
 * - ready: 서버가 내려준 historyId로 기록 동기화 및 결과 화면 이동 (기록 저장 실패로 historyId가 없어도 임시 세션 키로 결과 표시)
 * - end: 입력을 유지하고 못 찾은 표현(notFound)과 안내(guide)를 화면에 표시
 */
export function useAskQuestion() {
  const upsertServerRecord = useHistoryStore((state) => state.upsertServerRecord)
  const setInitialTurn = useSearchSessionStore((state) => state.setInitialTurn)
  const navigate = useNavigate()

  const [pending, setPending] = useState(false)
  const [endState, setEndState] = useState<SearchEndFeedback | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      controllerRef.current?.abort()
    }
  }, [])

  const clearFeedback = useCallback(() => {
    setEndState(null)
    setErrorMessage(null)
  }, [])

  const ask = useCallback(
    async (text: string): Promise<boolean> => {
      if (pending) return false
      const parsed = questionTextSchema.safeParse(text)
      if (!parsed.success) return false

      controllerRef.current?.abort()
      const controller = new AbortController()
      controllerRef.current = controller

      setPending(true)
      setEndState(null)
      setErrorMessage(null)

      try {
        const result = await sendSearchQuestion(
          { question: parsed.data, previousSessionId: null },
          controller.signal,
        )

        if (result.status === 'end') {
          setEndState({
            question: parsed.data,
            guide: result.guide,
            notFound: result.notFound,
          })
          return false
        }

        const now = new Date().toISOString()
        const historyId = result.historyId ?? null
        const sessionKey = historyId ?? `session-${result.sessionId}`

        setInitialTurn(sessionKey, historyId, {
          question: parsed.data,
          askedAt: now,
          response: result,
        })

        if (historyId) {
          upsertServerRecord({
            id: historyId,
            title: parsed.data,
            question: parsed.data,
            pinned: false,
            resultCount: result.total ?? undefined,
            askedAt: now,
            updatedAt: now,
          })
        }

        void navigate(searchResultPath(sessionKey))
        return true
      } catch (error) {
        if (isCancel(error)) return false
        setErrorMessage(
          getApiErrorMessage(error) ?? '검색 요청에 실패했어요. 잠시 뒤 다시 시도해 주세요.',
        )
        return false
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null
        }
        setPending(false)
      }
    },
    [pending, setInitialTurn, upsertServerRecord, navigate],
  )

  return { ask, pending, endState, errorMessage, clearFeedback }
}
