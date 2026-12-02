import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { create } from 'zustand'

import { deleteQuestionHistory, updateQuestionHistory } from '@/api/histories'
import { getQuerySession, historyQueries } from '@/api/query-keys'
import { useQuerySession } from '@/common/hooks/useQuerySession'
import { useAuthStore } from '@/common/stores/auth-store'

import type { QuestionRecord } from '../types'

interface HistoryState {
  records: QuestionRecord[]
  /** 서버에서 받은 목록으로 교체 */
  hydrate: (records: QuestionRecord[]) => void
  /** 새 질문을 기록하고 그 기록을 돌려줌 (검색 API 연동 전 임시 클라이언트 추가용) */
  add: (question: string) => QuestionRecord
  togglePin: (id: string) => void
  rename: (id: string, title: string) => void
  remove: (id: string) => void
}

/** 질문 기록 — 사이드바와 홈의 최근 검색이 같이 씀 (GET/PATCH/DELETE /api/v1/search/histories 연동) */
export const useHistoryStore = create<HistoryState>()((set, get) => ({
  records: [],
  hydrate: (records) => set({ records }),
  add: (question) => {
    const now = new Date().toISOString()
    const record: QuestionRecord = {
      id: crypto.randomUUID(),
      title: question,
      question,
      pinned: false,
      askedAt: now,
      updatedAt: now,
    }
    set((state) => ({ records: [record, ...state.records] }))
    return record
  },
  togglePin: (id) => {
    const prev = get().records
    const target = prev.find((r) => r.id === id)
    if (!target) return
    const nextPinned = !target.pinned
    set({
      records: prev.map((r) => (r.id === id ? { ...r, pinned: nextPinned } : r)),
    })
    const version = getQuerySession().version
    void updateQuestionHistory(id, { pinned: nextPinned })
      .then((updated) => {
        if (getQuerySession().version !== version) return
        set((state) => ({
          records: state.records.map((r) => (r.id === id ? updated : r)),
        }))
      })
      .catch(() => {
        if (getQuerySession().version !== version) return
        set({ records: prev })
      })
  },
  rename: (id, title) => {
    const prev = get().records
    if (!prev.some((r) => r.id === id)) return
    set({
      records: prev.map((r) => (r.id === id ? { ...r, title } : r)),
    })
    const version = getQuerySession().version
    void updateQuestionHistory(id, { title })
      .then((updated) => {
        if (getQuerySession().version !== version) return
        set((state) => ({
          records: state.records.map((r) => (r.id === id ? updated : r)),
        }))
      })
      .catch(() => {
        if (getQuerySession().version !== version) return
        set({ records: prev })
      })
  },
  remove: (id) => {
    const prev = get().records
    if (!prev.some((r) => r.id === id)) return
    set({ records: prev.filter((r) => r.id !== id) })
    const version = getQuerySession().version
    void deleteQuestionHistory(id).catch(() => {
      if (getQuerySession().version !== version) return
      set({ records: prev })
    })
  },
}))

// 로그인, 로그아웃(다른 탭 로그아웃 포함)마다 비움. 같은 탭에서 계정을 바꾸면 앞 사람 질문이 남지 않게
useAuthStore.subscribe((next, prev) => {
  if (next.sessionVersion !== prev.sessionVersion) {
    useHistoryStore.setState({ records: [] })
  }
})

/** UserLayout에서 호출해 서버 질문 기록을 스토어에 동기화 */
export function useSyncQuestionHistories() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const session = useQuerySession()
  const hydrate = useHistoryStore((state) => state.hydrate)
  const queryClient = useQueryClient()

  const query = useQuery({
    ...historyQueries.list(session),
    enabled: Boolean(accessToken),
  })

  useEffect(() => {
    if (query.data) {
      hydrate(query.data)
    } else if (query.data === null) {
      hydrate([])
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
