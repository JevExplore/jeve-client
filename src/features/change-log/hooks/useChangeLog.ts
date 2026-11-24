import { useMemo, useState } from 'react'

import type { ChangeLogEntry } from '../types'

export type ChangeLogTab = 'all' | 'review' | 'alias' | 'master' | 'reverted'

/** 한 페이지 행 수 기본값 (Figma 시안의 9건). 실제로는 표 높이에 맞춰 바뀜 */
export const DEFAULT_PAGE_SIZE = 9

const inTab = (entry: ChangeLogEntry, tab: ChangeLogTab) => {
  if (tab === 'all') return true
  if (tab === 'reverted') return entry.action === 'revert'
  if (tab === 'review') return entry.source === 'review' && entry.action !== 'revert'
  return entry.source === tab
}

/** 되돌릴 수 있는지 — 마스터 추가 · 이미 되돌린 건은 안 됨 */
export const canRevert = (entry: ChangeLogEntry) =>
  entry.action !== 'revert' && entry.source !== 'master' && Boolean(entry.detail.revertNote)

/** 처리 내역 — 탭 · 검색 · 페이지 · 선택 · 되돌리기 */
export function useChangeLog(initialEntries: ChangeLogEntry[], pageSize = DEFAULT_PAGE_SIZE) {
  const [entries, setEntries] = useState(initialEntries)
  const [tab, setTab] = useState<ChangeLogTab>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(initialEntries[0]?.id ?? null)

  const counts = useMemo(
    () =>
      Object.fromEntries(
        (['all', 'review', 'alias', 'master', 'reverted'] as const).map((t) => [
          t,
          entries.filter((e) => inTab(e, t)).length,
        ]),
      ) as Record<ChangeLogTab, number>,
    [entries],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return entries.filter(
      (e) =>
        inTab(e, tab) &&
        (!q || [e.target, e.result, e.actor, e.prefix ?? ''].join(' ').toLowerCase().includes(q)),
    )
  }, [entries, tab, query])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageStart = (currentPage - 1) * pageSize

  /** 되돌리기 — 처리를 '되돌림'으로 바꾸고 꼬리표를 지움 (지금은 목데이터만 바뀜) */
  const revert = (id: string) =>
    setEntries((prev) =>
      prev.map((e) =>
        e.id === id && canRevert(e)
          ? {
              ...e,
              action: 'revert',
              tag: undefined,
              detail: { ...e.detail, revertNote: undefined },
            }
          : e,
      ),
    )

  return {
    counts,
    tab,
    setTab: (t: ChangeLogTab) => {
      setTab(t)
      setPage(1)
    },
    query,
    setQuery: (q: string) => {
      setQuery(q)
      setPage(1)
    },
    page: currentPage,
    setPage,
    totalPages,
    pageStart,
    pageItems: filtered.slice(pageStart, pageStart + pageSize),
    filteredCount: filtered.length,
    selected: entries.find((e) => e.id === selectedId) ?? null,
    select: setSelectedId,
    clearSelection: () => setSelectedId(null),
    revert,
  }
}
