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

/** 검색 API(#77) 연결 전 add()로 만든 임시 기록 ID — 서버에 없어 PATCH/DELETE 호출을 생략 */
const localOnlyIds = new Set<string>()

/** 질문 기록 — 사이드바와 홈의 최근 검색이 같이 씀 (GET/PATCH/DELETE /api/v1/search/histories 연동) */
export const useHistoryStore = create<HistoryState>()((set, get) => ({
  records: [],
  hydrate: (records) => {
    const serverIds = new Set(records.map((r) => r.id))
    const localOnly = get().records.filter((r) => localOnlyIds.has(r.id) && !serverIds.has(r.id))
    set({ records: [...localOnly, ...records] })
  },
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
    localOnlyIds.add(record.id)
    set((state) => ({ records: [record, ...state.records] }))
    return record
  },
  togglePin: (id) => {
    const target = get().records.find((r) => r.id === id)
    if (!target) return
    const prevPinned = target.pinned
    const nextPinned = !prevPinned
    set((state) => ({
      records: state.records.map((r) => (r.id === id ? { ...r, pinned: nextPinned } : r)),
    }))
    if (localOnlyIds.has(id)) return
    const version = getQuerySession().version
    void updateQuestionHistory(id, { pinned: nextPinned })
      .then((updated) => {
        if (getQuerySession().version !== version) return
        set((state) => ({
          records: state.records.map((r) =>
            r.id === id ? { ...r, pinned: updated.pinned, updatedAt: updated.updatedAt } : r,
          ),
        }))
      })
      .catch(() => {
        if (getQuerySession().version !== version) return
        // 실패한 기록의 pinned만 되돌려 동시 진행 중인 다른 기록 변경을 덮어쓰지 않음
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
    if (localOnlyIds.has(id)) return
    const version = getQuerySession().version
    void updateQuestionHistory(id, { title })
      .then((updated) => {
        if (getQuerySession().version !== version) return
        set((state) => ({
          records: state.records.map((r) =>
            r.id === id ? { ...r, title: updated.title, updatedAt: updated.updatedAt } : r,
          ),
        }))
      })
      .catch(() => {
        if (getQuerySession().version !== version) return
        // 실패한 기록의 title만 되돌림
        set((state) => ({
          records: state.records.map((r) => (r.id === id ? { ...r, title: prevTitle } : r)),
        }))
      })
  },
  remove: (id) => {
    const target = get().records.find((r) => r.id === id)
    if (!target) return
    set((state) => ({ records: state.records.filter((r) => r.id !== id) }))
    if (localOnlyIds.delete(id)) return
    const version = getQuerySession().version
    void deleteQuestionHistory(id).catch(() => {
      if (getQuerySession().version !== version) return
      // 실패한 기록 하나만 복구 (다른 기록 변경 유지)
      set((state) =>
        state.records.some((r) => r.id === id) ? state : { records: [target, ...state.records] },
      )
    })
  },
}))

// 로그인, 로그아웃(다른 탭 로그아웃 포함)마다 비움. 같은 탭에서 계정을 바꾸면 앞 사람 질문이 남지 않게
useAuthStore.subscribe((next, prev) => {
  if (next.sessionVersion !== prev.sessionVersion) {
    localOnlyIds.clear()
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
      localOnlyIds.clear()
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
