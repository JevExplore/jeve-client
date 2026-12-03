import { create } from 'zustand'

import type { SearchReadyResponse } from '@/api/search'
import { useAuthStore } from '@/common/stores/auth-store'

export interface SearchTurn {
  question: string
  askedAt: string
  response: SearchReadyResponse
}

export interface SearchSessionEntry {
  key: string
  historyId: string | null
  turns: SearchTurn[]
}

interface SearchSessionState {
  sessions: Record<string, SearchSessionEntry>
  setInitialTurn: (key: string, historyId: string | null, turn: SearchTurn) => void
  appendTurn: (key: string, turn: SearchTurn) => void
}

/**
 * 진행 중인 검색 세션 응답 캐시 (historyId 또는 임시 세션 키 기준).
 * 로그인 세션이 바뀌면 비워 앞 계정 검색 결과가 남지 않게 한다.
 */
export const useSearchSessionStore = create<SearchSessionState>()((set) => ({
  sessions: {},
  setInitialTurn: (key, historyId, turn) =>
    set((state) => ({
      sessions: {
        ...state.sessions,
        [key]: { key, historyId, turns: [turn] },
      },
    })),
  appendTurn: (key, turn) =>
    set((state) => {
      const existing = state.sessions[key]
      if (!existing) {
        return {
          sessions: {
            ...state.sessions,
            [key]: { key, historyId: turn.response.historyId ?? null, turns: [turn] },
          },
        }
      }
      return {
        sessions: {
          ...state.sessions,
          [key]: {
            ...existing,
            historyId: turn.response.historyId ?? existing.historyId,
            turns: [...existing.turns, turn],
          },
        },
      }
    }),
}))

useAuthStore.subscribe((next, prev) => {
  if (next.sessionVersion !== prev.sessionVersion) {
    useSearchSessionStore.setState({ sessions: {} })
  }
})
