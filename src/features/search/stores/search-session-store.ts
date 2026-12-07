import { create } from 'zustand'

import type { ReplayStep, SearchReadyResponse } from '@/api/search'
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
  /** 다시 연 기록에서 turns 앞에 이어 물었던 질문들 */
  earlierQuestions?: string[]
  earlierSteps?: ReplayStep[]
}

interface SearchSessionState {
  sessions: Record<string, SearchSessionEntry>
  /** 현재 로그인 세션에서 삭제 진행 중이거나 완료된 기록 ID (구독 가능 상태) */
  deletedHistoryIds: ReadonlySet<string>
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
  /** 임시 키(session-*)로 시작한 세션에 실제 historyId가 생기면 키와 historyId를 함께 승격 */
  moveSessionKey: (fromKey: string, toHistoryId: string, expectedSessionVersion?: number) => boolean
  replaceReopenedSession: (
    previous: SearchSessionEntry,
    reopened: SearchSessionEntry,
    expectedSessionVersion: number,
  ) => void
  removeByHistoryId: (historyId: string) => SearchSessionEntry[]
  restoreAfterDeleteFailure: (historyId: string, entries: SearchSessionEntry[]) => void
  isDeleted: (historyId: string) => boolean
}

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
  deletedHistoryIds: new Set<string>(),
  setInitialTurn: (key, historyId, turn, expectedSessionVersion) => {
    if (isStaleSession(expectedSessionVersion)) return
    set((state) => {
      let nextDeleted = state.deletedHistoryIds
      if (historyId && state.deletedHistoryIds.has(historyId)) {
        const copy = new Set(state.deletedHistoryIds)
        copy.delete(historyId)
        nextDeleted = copy
      }
      return {
        deletedHistoryIds: nextDeleted,
        sessions: {
          ...state.sessions,
          [key]: { key, historyId, turns: [turn] },
        },
      }
    })
  },
  appendTurn: (key, turn, expectedSessionVersion, seedEntry) => {
    if (isStaleSession(expectedSessionVersion)) return false
    const { sessions: current, deletedHistoryIds } = get()
    const existing = Object.hasOwn(current, key) ? current[key] : undefined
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
      const latest = Object.hasOwn(state.sessions, key) ? state.sessions[key] : undefined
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
  moveSessionKey: (fromKey, toHistoryId, expectedSessionVersion) => {
    if (isStaleSession(expectedSessionVersion)) return false
    const { sessions, deletedHistoryIds } = get()
    if (deletedHistoryIds.has(toHistoryId)) return false
    const existing = Object.hasOwn(sessions, fromKey) ? sessions[fromKey] : undefined
    if (!existing) return false
    set((state) => {
      const latest = Object.hasOwn(state.sessions, fromKey) ? state.sessions[fromKey] : undefined
      if (!latest || state.deletedHistoryIds.has(toHistoryId)) return state
      const rest = Object.fromEntries(Object.entries(state.sessions).filter(([k]) => k !== fromKey))
      return {
        sessions: {
          ...rest,
          [toHistoryId]: { ...latest, key: toHistoryId, historyId: toHistoryId },
        },
      }
    })
    return true
  },
  replaceReopenedSession: (previous, reopened, expectedSessionVersion) => {
    if (isStaleSession(expectedSessionVersion)) return
    const { sessions, deletedHistoryIds } = get()
    if (
      previous.key !== reopened.key ||
      previous.historyId !== reopened.historyId ||
      sessions[previous.key] !== previous ||
      (reopened.historyId !== null && deletedHistoryIds.has(reopened.historyId))
    )
      return
    set({ sessions: { ...sessions, [reopened.key]: reopened } })
  },
  removeByHistoryId: (historyId) => {
    const removed: SearchSessionEntry[] = []
    set((state) => {
      const nextDeleted = new Set(state.deletedHistoryIds)
      nextDeleted.add(historyId)
      const nextEntries: Array<[string, SearchSessionEntry]> = []
      for (const [key, entry] of Object.entries(state.sessions)) {
        if (key === historyId || entry.historyId === historyId) {
          removed.push(entry)
        } else {
          nextEntries.push([key, entry])
        }
      }
      return {
        deletedHistoryIds: nextDeleted,
        sessions: removed.length === 0 ? state.sessions : Object.fromEntries(nextEntries),
      }
    })
    return removed
  },
  restoreAfterDeleteFailure: (historyId, entries) => {
    set((state) => {
      const nextDeleted = new Set(state.deletedHistoryIds)
      nextDeleted.delete(historyId)
      if (entries.length === 0) {
        return { deletedHistoryIds: nextDeleted }
      }
      const next = { ...state.sessions }
      for (const entry of entries) {
        if (!Object.hasOwn(next, entry.key)) {
          next[entry.key] = entry
        }
      }
      return { deletedHistoryIds: nextDeleted, sessions: next }
    })
  },
  isDeleted: (historyId) => get().deletedHistoryIds.has(historyId),
}))

useAuthStore.subscribe((next, prev) => {
  if (next.sessionVersion !== prev.sessionVersion) {
    useSearchSessionStore.setState({
      sessions: {},
      deletedHistoryIds: new Set<string>(),
    })
  }
})
