import { create } from 'zustand'

import { useAuthStore } from '@/common/stores/auth-store'
import { MOCK_QUESTION_HISTORY } from '@/mocks/question-history'

import type { QuestionRecord } from '../types'

interface HistoryState {
  records: QuestionRecord[]
  /** 새 질문을 기록하고 그 기록을 돌려줌 (결과 화면 주소에 씀) */
  add: (question: string) => QuestionRecord
  togglePin: (id: string) => void
  rename: (id: string, title: string) => void
  remove: (id: string) => void
}

/** 질문 기록 — 사이드바와 홈의 최근 검색이 같이 씀. TODO: 질문 기록 API가 나오면 서버 상태로 교체 */
export const useHistoryStore = create<HistoryState>()((set) => ({
  records: MOCK_QUESTION_HISTORY,
  add: (question) => {
    const record: QuestionRecord = {
      id: crypto.randomUUID(),
      title: question,
      question,
      pinned: false,
      askedAt: new Date().toISOString(),
    }
    set((state) => ({ records: [record, ...state.records] }))
    return record
  },
  togglePin: (id) =>
    set((state) => ({
      records: state.records.map((r) => (r.id === id ? { ...r, pinned: !r.pinned } : r)),
    })),
  rename: (id, title) =>
    set((state) => ({ records: state.records.map((r) => (r.id === id ? { ...r, title } : r)) })),
  remove: (id) => set((state) => ({ records: state.records.filter((r) => r.id !== id) })),
}))

// 로그인, 로그아웃(다른 탭 로그아웃 포함)마다 처음 상태로. 같은 탭에서 계정을 바꾸면 앞 사람 질문이 남지 않게
useAuthStore.subscribe((next, prev) => {
  if (next.sessionVersion !== prev.sessionVersion) {
    useHistoryStore.setState({ records: MOCK_QUESTION_HISTORY })
  }
})

/** 최근에 물어본 순서 */
export const byRecent = (a: QuestionRecord, b: QuestionRecord) =>
  Date.parse(b.askedAt) - Date.parse(a.askedAt)
