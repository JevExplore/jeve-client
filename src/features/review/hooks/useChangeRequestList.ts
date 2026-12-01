import { useMemo, useState } from 'react'

import type { ChangeRequestItem } from '../types'
import { useActorLabel } from './useActorLabel'
import { DEFAULT_PAGE_SIZE, type ReviewTab } from './useReviewQueue'

/**
 * 검색어가 사람 · 코드 · 표기 · 보낸 메모 · 보낸 사람 중 하나에 들어 있는지.
 * 보낸 사람은 화면에 보이는 이름으로 찾음 (계정 id를 같이 찾으면 'a', '1' 같은 짧은 검색어에 안 보이는 글자로 걸림)
 */
function matches(item: ChangeRequestItem, query: string, actorLabel: (actor: string) => string) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [item.person, item.rowCode, item.source, item.note, actorLabel(item.actor)]
    .join(' ')
    .toLowerCase()
    .includes(q)
}

/** 수정 요청 목록 — 유형 탭 · 검색 · 페이지 (읽기 전용이라 고르기 · 처리는 없음) */
export function useChangeRequestList(items: ChangeRequestItem[], pageSize = DEFAULT_PAGE_SIZE) {
  const [tab, setTab] = useState<ReviewTab>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const actorLabel = useActorLabel()

  const counts = useMemo(
    () => ({
      all: items.length,
      project: items.filter((i) => i.type === 'project').length,
      role: items.filter((i) => i.type === 'role').length,
      tech: items.filter((i) => i.type === 'tech').length,
    }),
    [items],
  )

  const filtered = useMemo(
    () => items.filter((i) => (tab === 'all' || i.type === tab) && matches(i, query, actorLabel)),
    [items, tab, query, actorLabel],
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageStart = (currentPage - 1) * pageSize

  return {
    counts,
    tab,
    // 탭 · 검색이 바뀌면 첫 페이지로
    setTab: (value: ReviewTab) => {
      setTab(value)
      setPage(1)
    },
    query,
    setQuery: (value: string) => {
      setQuery(value)
      setPage(1)
    },
    page: currentPage,
    setPage,
    totalPages,
    pageStart,
    pageItems: filtered.slice(pageStart, pageStart + pageSize),
    filteredCount: filtered.length,
  }
}
