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
  setInitialTurn: (
    key: string,
    historyId: string | null,
    turn: SearchTurn,
    expectedSessionVersion?: number,
  ) => void
  appendTurn: (
    key: string,
    turn: SearchTurn,
    expectedSessionVersion?: number,
    seedEntry?: SearchSessionEntry,
  ) => void
  removeByHistoryId: (historyId: string) => void
}

/** 현재 로그인 세션에서 삭제된 기록 ID — 진행 중이던 이어 묻기 응답이 삭제된 세션을 되살리지 않게 */
const deletedHistoryIds = new Set<string>()

function isStaleSession(expectedSessionVersion?: number) {
  return (
    expectedSessionVersion !== undefined &&
    useAuthStore.getState().sessionVersion !== expectedSessionVersion
  )
}

/**
 * 진행 중인 검색 세션 응답 캐시 (historyId 또는 임시 세션 키 기준).
 * 로그인 세션이 바뀌면 비워 앞 계정 검색 결과가 남지 않게 한다.
 */
export const useSearchSessionStore = create<SearchSessionState>()((set) => ({
  sessions: {},
  setInitialTurn: (key, historyId, turn, expectedSessionVersion) => {
    if (isStaleSession(expectedSessionVersion)) return
    if (historyId) deletedHistoryIds.delete(historyId)
    set((state) => ({
      sessions: {
        ...state.sessions,
        [key]: { key, historyId, turns: [turn] },
      },
    }))
  },
  appendTurn: (key, turn, expectedSessionVersion, seedEntry) => {
    if (isStaleSession(expectedSessionVersion)) return
    set((state) => {
      const existing = state.sessions[key]
      if (!existing) {
        if (!seedEntry) return state
        const seedHistoryId = seedEntry.historyId ?? turn.response.historyId ?? null
        if (seedHistoryId && deletedHistoryIds.has(seedHistoryId)) return state
        return {
          sessions: {
            ...state.sessions,
            [key]: {
              ...seedEntry,
              historyId: seedHistoryId,
              turns: [...seedEntry.turns, turn],
            },
          },
        }
      }
      if (existing.historyId && deletedHistoryIds.has(existing.historyId)) return state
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
    })
  },
  removeByHistoryId: (historyId) => {
    deletedHistoryIds.add(historyId)
    set((state) => {
      const nextEntries = Object.entries(state.sessions).filter(
        ([key, entry]) => key !== historyId && entry.historyId !== historyId,
      )
      if (nextEntries.length === Object.keys(state.sessions).length) return state
      return { sessions: Object.fromEntries(nextEntries) }
    })
  },
}))

useAuthStore.subscribe((next, prev) => {
  if (next.sessionVersion !== prev.sessionVersion) {
    deletedHistoryIds.clear()
    useSearchSessionStore.setState({ sessions: {} })
  }
})
