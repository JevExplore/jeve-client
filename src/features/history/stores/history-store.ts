import { useEffect } from 'react'
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { create } from 'zustand'

import { deleteQuestionHistory, updateQuestionHistory } from '@/api/histories'
import { getQuerySession, historyQueries, type QuerySession } from '@/api/query-keys'
import { useQuerySession } from '@/common/hooks/useQuerySession'
import { useAuthStore } from '@/common/stores/auth-store'
import { useSearchSessionStore } from '@/features/search/stores/search-session-store'

import type { QuestionRecord } from '../types'

interface HistoryState {
  records: QuestionRecord[]
  /** 서버에서 받은 목록으로 교체 (진행 중인 낙관적 변경은 유지) */
  hydrate: (records: QuestionRecord[]) => void
  /** 서버가 저장한 실제 질문 기록(historyId)을 스토어·캐시에 즉시 반영 */
  upsertServerRecord: (record: QuestionRecord, expectedSessionVersion?: number) => void
  togglePin: (id: string) => void
  rename: (id: string, title: string) => void
  remove: (id: string) => void
}

/** 항목·필드별 최신 요청 순번 — 연속 호출 시 늦게 도착한 앞 응답·오류가 최신 상태를 덮지 않게 */
const pinSeq = new Map<string, number>()
const renameSeq = new Map<string, number>()
/** 진행 중인 낙관적 변경 — hydrate 시 캐시 동기화가 진행 중 변경을 잠깐 덮는 깜빡임 방지 */
const pinInFlight = new Set<string>()
const renameInFlight = new Set<string>()
const pendingDeletes = new Set<string>()
/** UserLayout 마운트 동안 등록되는 React Query 클라이언트 (성공 시 staleTime 캐시 동기화용) */
let activeQueryClient: QueryClient | null = null

function clearPendingState() {
  pinSeq.clear()
  renameSeq.clear()
  pinInFlight.clear()
  renameInFlight.clear()
  pendingDeletes.clear()
}

function syncHistoryCache(
  session: QuerySession,
  updater: (records: QuestionRecord[]) => QuestionRecord[],
) {
  if (!activeQueryClient) return
  const key = historyQueries.list(session).queryKey
  activeQueryClient.setQueryData<QuestionRecord[] | null>(key, (prev) =>
    Array.isArray(prev) ? updater(prev) : prev,
  )
}

/** 질문 기록 — 사이드바와 홈의 최근 검색이 같이 씀 (GET/PATCH/DELETE /api/v1/search/histories 연동) */
export const useHistoryStore = create<HistoryState>()((set, get) => ({
  records: [],
  hydrate: (records) => {
    const current = new Map(get().records.map((r) => [r.id, r]))
    const { isDeleted } = useSearchSessionStore.getState()
    const merged = records
      .filter((r) => !pendingDeletes.has(r.id) && !isDeleted(r.id))
      .map((r) => {
        const cur = current.get(r.id)
        if (!cur) return r
        return {
          ...r,
          ...(pinInFlight.has(r.id) ? { pinned: cur.pinned } : {}),
          ...(renameInFlight.has(r.id) ? { title: cur.title } : {}),
        }
      })
    set({ records: merged })
  },
  upsertServerRecord: (record, expectedSessionVersion) => {
    const session = getQuerySession()
    if (expectedSessionVersion !== undefined && session.version !== expectedSessionVersion) return
    if (pendingDeletes.has(record.id) || useSearchSessionStore.getState().isDeleted(record.id)) {
      return
    }
    const apply = (records: QuestionRecord[]) => {
      const existing = records.find((r) => r.id === record.id)
      if (!existing) return [record, ...records]
      return records.map((r) =>
        r.id === record.id
          ? {
              ...r,
              resultCount: record.resultCount ?? r.resultCount,
              updatedAt: record.updatedAt ?? r.updatedAt,
            }
          : r,
      )
    }
    set((state) => ({ records: apply(state.records) }))
    syncHistoryCache(session, apply)
    if (activeQueryClient) {
      void activeQueryClient.invalidateQueries({ queryKey: historyQueries.list(session).queryKey })
    }
  },
  togglePin: (id) => {
    const target = get().records.find((r) => r.id === id)
    if (!target) return
    const prevPinned = target.pinned
    const nextPinned = !prevPinned
    set((state) => ({
      records: state.records.map((r) => (r.id === id ? { ...r, pinned: nextPinned } : r)),
    }))
    const session = getQuerySession()
    const seq = (pinSeq.get(id) ?? 0) + 1
    pinSeq.set(id, seq)
    pinInFlight.add(id)
    void updateQuestionHistory(id, { pinned: nextPinned })
      .then((updated) => {
        if (getQuerySession().version !== session.version || pinSeq.get(id) !== seq) return
        pinInFlight.delete(id)
        set((state) => ({
          records: state.records.map((r) =>
            r.id === id ? { ...r, pinned: updated.pinned, updatedAt: updated.updatedAt } : r,
          ),
        }))
        syncHistoryCache(session, (records) =>
          records.map((r) =>
            r.id === id ? { ...r, pinned: updated.pinned, updatedAt: updated.updatedAt } : r,
          ),
        )
      })
      .catch(() => {
        if (getQuerySession().version !== session.version || pinSeq.get(id) !== seq) return
        pinInFlight.delete(id)
        // 최신 요청이 실패한 경우에만 해당 기록의 pinned를 되돌림
        set((state) => ({
          records: state.records.map((r) => (r.id === id ? { ...r, pinned: prevPinned } : r)),
        }))
      })
  },
  rename: (id, title) => {
    const target = get().records.find((r) => r.id === id)
    if (!target) return
    const prevTitle = target.title
    set((state) => ({
      records: state.records.map((r) => (r.id === id ? { ...r, title } : r)),
    }))
    const session = getQuerySession()
    const seq = (renameSeq.get(id) ?? 0) + 1
    renameSeq.set(id, seq)
    renameInFlight.add(id)
    void updateQuestionHistory(id, { title })
      .then((updated) => {
        if (getQuerySession().version !== session.version || renameSeq.get(id) !== seq) return
        renameInFlight.delete(id)
        set((state) => ({
          records: state.records.map((r) =>
            r.id === id ? { ...r, title: updated.title, updatedAt: updated.updatedAt } : r,
          ),
        }))
        syncHistoryCache(session, (records) =>
          records.map((r) =>
            r.id === id ? { ...r, title: updated.title, updatedAt: updated.updatedAt } : r,
          ),
        )
      })
      .catch(() => {
        if (getQuerySession().version !== session.version || renameSeq.get(id) !== seq) return
        renameInFlight.delete(id)
        // 최신 요청이 실패한 경우에만 해당 기록의 title을 되돌림
        set((state) => ({
          records: state.records.map((r) => (r.id === id ? { ...r, title: prevTitle } : r)),
        }))
      })
  },
  remove: (id) => {
    const target = get().records.find((r) => r.id === id)
    if (!target) return
    set((state) => ({ records: state.records.filter((r) => r.id !== id) }))
    const session = getQuerySession()
    pendingDeletes.add(id)
    const evictedSessions = useSearchSessionStore.getState().removeByHistoryId(id)
    if (activeQueryClient) {
      activeQueryClient.removeQueries({
        queryKey: historyQueries.result(session, id).queryKey,
        exact: true,
      })
    }
    void deleteQuestionHistory(id)
      .then(() => {
        if (getQuerySession().version !== session.version) return
        pendingDeletes.delete(id)
        pinSeq.delete(id)
        renameSeq.delete(id)
        pinInFlight.delete(id)
        renameInFlight.delete(id)
        useSearchSessionStore.getState().removeByHistoryId(id)
        if (activeQueryClient) {
          activeQueryClient.removeQueries({
            queryKey: historyQueries.result(session, id).queryKey,
            exact: true,
          })
        }
        syncHistoryCache(session, (records) => records.filter((r) => r.id !== id))
      })
      .catch(() => {
        if (getQuerySession().version !== session.version) return
        pendingDeletes.delete(id)
        useSearchSessionStore.getState().restoreAfterDeleteFailure(id, evictedSessions)
        // 실패한 기록 하나만 복구 (다른 기록 변경 및 동시 진행 중 pin/rename 순번 유지)
        set((state) =>
          state.records.some((r) => r.id === id) ? state : { records: [target, ...state.records] },
        )
      })
  },
}))

// 로그인, 로그아웃(다른 탭 로그아웃 포함)마다 비움. 같은 탭에서 계정을 바꾸면 앞 사람 질문이 남지 않게
useAuthStore.subscribe((next, prev) => {
  if (next.sessionVersion !== prev.sessionVersion) {
    clearPendingState()
    useHistoryStore.setState({ records: [] })
  }
})

/** UserLayout에서 호출해 서버 질문 기록을 스토어에 동기화 */
export function useSyncQuestionHistories() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const session = useQuerySession()
  const hydrate = useHistoryStore((state) => state.hydrate)
  const queryClient = useQueryClient()

  useEffect(() => {
    activeQueryClient = queryClient
    return () => {
      if (activeQueryClient === queryClient) activeQueryClient = null
    }
  }, [queryClient])

  const query = useQuery({
    ...historyQueries.list(session),
    enabled: Boolean(accessToken),
  })

  useEffect(() => {
    if (query.data) {
      hydrate(query.data)
    } else if (query.data === null) {
      clearPendingState()
      useHistoryStore.setState({ records: [] })
    }
  }, [query.data, hydrate])

  return {
    ...query,
    invalidate: () => void queryClient.invalidateQueries({ queryKey: historyQueries.all(session) }),
  }
}

/** 최근에 묻거나 이어 물은 순서 (updatedAt 우선, 없으면 askedAt) */
export const byRecent = (a: QuestionRecord, b: QuestionRecord) =>
  Date.parse(b.updatedAt ?? b.askedAt) - Date.parse(a.updatedAt ?? a.askedAt)
