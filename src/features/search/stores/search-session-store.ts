import { create } from 'zustand'

import type { ReplayStep, SearchReadyResponse } from '@/api/search'
import { useAuthStore } from '@/common/stores/auth-store'

export interface SearchTurn {
  question: string
  askedAt: string
  response: SearchReadyResponse
  /** 기록의 몇 번째 단계인지. 기록에 저장되지 않은 결과면 없음 */
  step?: number
  /** 이어 물은 앞 결과의 sessionId (이 화면에서 물은 것만) */
  after?: string
}

/** 질문 기록 하나를 보는 동안 가진 결과들 */
export interface SearchSessionEntry {
  key: string
  historyId: string | null
  /** 이 탭에 결과가 있는 단계. 받은 순서라 마지막이 가장 최근에 물은 것 */
  turns: SearchTurn[]
  /** 서버가 알려 준 기록 전체 단계 (다른 탭에서 물은 것 포함) */
  steps?: ReplayStep[]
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
  removeByHistoryId: (historyId: string) => SearchSessionEntry[]
  restoreAfterDeleteFailure: (historyId: string, entries: SearchSessionEntry[]) => void
  isDeleted: (historyId: string) => boolean
}

/** 결과가 기록의 몇 번째 단계인지. 배포 전 서버는 번호를 안 줘서, 기록에 저장됐으면 아는 단계의 다음 번호 */
function withStep(turn: SearchTurn, entry?: SearchSessionEntry): SearchTurn {
  const { historyId, selectedStep } = turn.response
  if (turn.step || !historyId) return turn
  const known = [
    0,
    ...(entry?.steps ?? []).map(({ step }) => step),
    ...(entry?.turns ?? []).map(({ step }) => step ?? 0),
  ]
  return { ...turn, step: selectedStep ?? Math.max(...known) + 1 }
}

/**
 * 새 결과를 붙인 세션. 화면이 다시 열어 둔 단계(seed)가 세션에 없으면 같이 넣음.
 * 같은 자리에서 했던 질문이면 서버가 원래 단계 번호를 주므로 그 단계의 앞 결과와 바꿈
 */
function withTurn(
  entry: SearchSessionEntry,
  turn: SearchTurn,
  seed?: SearchSessionEntry,
): SearchSessionEntry {
  const has = ({ step, response }: SearchTurn) =>
    entry.turns.some((held) =>
      step ? held.step === step : held.response.sessionId === response.sessionId,
    )
  const turns = [...entry.turns, ...(seed?.turns ?? []).filter((opened) => !has(opened))]
  const steps = turn.response.steps ?? seed?.steps ?? entry.steps
  const base = { ...entry, historyId: turn.response.historyId ?? entry.historyId, turns, steps }
  const added = withStep(turn, base)
  return { ...base, turns: [...turns.filter(({ step }) => !step || step !== added.step), added] }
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
          [key]: {
            key,
            historyId,
            turns: [withStep(turn)],
            steps: turn.response.steps ?? undefined,
          },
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
          [key]: withTurn(seedEntry, turn),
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
          [key]: withTurn(latest, turn, seedEntry),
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
