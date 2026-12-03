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
  /** 실제 반영되었으면 true, 세션 만료·삭제된 기록 등으로 무시되었으면 false */
  appendTurn: (
    key: string,
    turn: SearchTurn,
    expectedSessionVersion?: number,
    seedEntry?: SearchSessionEntry,
  ) => boolean
  removeByHistoryId: (historyId: string) => SearchSessionEntry[]
  restoreAfterDeleteFailure: (historyId: string, entries: SearchSessionEntry[]) => void
  isDeleted: (historyId: string) => boolean
}

/** 현재 로그인 세션에서 삭제 진행 중이거나 완료된 기록 ID — 늦게 도착한 이어 묻기가 세션을 되살리지 않게 */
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
export const useSearchSessionStore = create<SearchSessionState>()((set, get) => ({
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
    if (isStaleSession(expectedSessionVersion)) return false
    const current = get().sessions
    const existing = current[key]
    if (!existing) {
      if (!seedEntry) return false
      const seedHistoryId = seedEntry.historyId ?? turn.response.historyId ?? null
      if (seedHistoryId && deletedHistoryIds.has(seedHistoryId)) return false
      set((state) => ({
        sessions: {
          ...state.sessions,
          [key]: {
            ...seedEntry,
            historyId: seedHistoryId,
            turns: [...seedEntry.turns, turn],
          },
        },
      }))
      return true
    }
    const targetHistoryId = turn.response.historyId ?? existing.historyId
    if (
      (existing.historyId && deletedHistoryIds.has(existing.historyId)) ||
      (targetHistoryId && deletedHistoryIds.has(targetHistoryId))
    ) {
      return false
    }
    set((state) => {
      const latest = state.sessions[key]
      if (!latest) return state
      return {
        sessions: {
          ...state.sessions,
          [key]: {
            ...latest,
            historyId: targetHistoryId,
            turns: [...latest.turns, turn],
          },
        },
      }
    })
    return true
  },
  removeByHistoryId: (historyId) => {
    deletedHistoryIds.add(historyId)
    const removed: SearchSessionEntry[] = []
    set((state) => {
      const nextEntries: Array<[string, SearchSessionEntry]> = []
      for (const [key, entry] of Object.entries(state.sessions)) {
        if (key === historyId || entry.historyId === historyId) {
          removed.push(entry)
        } else {
          nextEntries.push([key, entry])
        }
      }
      if (removed.length === 0) return state
      return { sessions: Object.fromEntries(nextEntries) }
    })
    return removed
  },
  restoreAfterDeleteFailure: (historyId, entries) => {
    deletedHistoryIds.delete(historyId)
    if (entries.length === 0) return
    set((state) => {
      const next = { ...state.sessions }
      for (const entry of entries) {
        if (!next[entry.key]) {
          next[entry.key] = entry
        }
      }
      return { sessions: next }
    })
  },
  isDeleted: (historyId) => deletedHistoryIds.has(historyId),
}))

useAuthStore.subscribe((next, prev) => {
  if (next.sessionVersion !== prev.sessionVersion) {
    deletedHistoryIds.clear()
    useSearchSessionStore.setState({ sessions: {} })
  }
})
