import { useEffect, useMemo, useRef, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'

import type { ChangeItem } from '@/api/dashboard'
import { dashboardQueries } from '@/api/query-keys'
import { useQuerySession } from '@/common/hooks/useQuerySession'
import type { ReviewType } from '@/common/types/review'

import type { ChangeAction, ChangeCode, ChangeLogEntry, ChangeSource } from '../types'

export type ChangeLogTab = 'all' | 'review' | 'alias' | 'master'

/** 한 페이지 행 수 기본값 (Figma 시안의 9건). 실제로는 표 높이에 맞춰 바뀜 */
export const DEFAULT_PAGE_SIZE = 9

const BRANCH_TO_TYPE: Record<string, ReviewType> = {
  client_project: 'project',
  tech: 'tech',
  role: 'role',
}

const BRANCH_LABEL: Record<string, string> = {
  client_project: '고객사·프로젝트',
  tech: '기술',
  role: '역할',
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function formatKstParts(iso?: string | null): { time: string; date: string; full: string } {
  if (!iso) return { time: '-', date: '-', full: '-' }
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return { time: '-', date: '-', full: iso }
  const kst = new Date(parsed.getTime() + 9 * 60 * 60 * 1000)
  const year = kst.getUTCFullYear()
  const month = kst.getUTCMonth() + 1
  const day = kst.getUTCDate()
  const hour = String(kst.getUTCHours()).padStart(2, '0')
  const minute = String(kst.getUTCMinutes()).padStart(2, '0')
  return {
    time: `${hour}:${minute}`,
    date: `${month}월 ${day}일`,
    full: `${year}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')} ${hour}:${minute}`,
  }
}

function mapSource(source: string): ChangeSource {
  if (source === 'dictionary') return 'alias'
  if (source === 'master') return 'master'
  return 'review'
}

function mapAction(action: string): ChangeAction {
  if (action === 'alias_add') return 'add'
  if (action === 'alias_deactivate') return 'deactivate'
  if (action === 'alias_block') return 'block'
  if (action === 'changes_requested') return 'edit'
  return 'approve'
}

function resolveActor(item: ChangeItem): string {
  const named = item.actorName?.trim()
  if (named) return named
  if (item.source === 'auto') return '자동 확정'
  const raw = item.actor?.trim()
  if (!raw) return '시스템'
  if (UUID_RE.test(raw)) return '알 수 없는 관리자'
  return raw
}

function mapChangeItem(item: ChangeItem): ChangeLogEntry {
  const { time, date, full } = formatKstParts(item.at)
  const type: ReviewType = BRANCH_TO_TYPE[item.branch] ?? 'project'
  const source = mapSource(item.source)
  const action = mapAction(item.action)

  const prefix =
    item.action === 'alias_add'
      ? '별칭 추가'
      : item.action === 'alias_deactivate'
        ? '별칭 끔'
        : item.action === 'alias_block'
          ? '별칭 막힘'
          : item.action === 'changes_requested'
            ? '수정 요청'
            : item.source === 'auto'
              ? '자동 확정'
              : undefined

  const target = item.target?.trim() || item.rowId || item.id
  const resultNames = item.results.map((r) => (r.name ? `${r.id} ${r.name}` : r.id))
  const result = resultNames.length > 0 ? `→ ${resultNames.join(' · ')}` : '처리 완료'

  const actor = resolveActor(item)

  const after: ChangeCode[] =
    item.results.length > 0
      ? item.results.map((r) => ({
          code: r.id,
          label: r.name ?? r.id,
          note:
            item.source === 'auto'
              ? '자동 확정'
              : item.source === 'dictionary'
                ? '별칭 사전 반영'
                : '관리자 검토 반영',
        }))
      : [{ label: result, note: prefix ?? '처리 완료' }]

  const info: { label: string; value: string }[] = []
  if (item.rowId) {
    info.push({
      label: '이력 행',
      value: item.personName ? `${item.rowId} · ${item.personName}` : item.rowId,
    })
  }
  info.push({
    label: '갈래',
    value: BRANCH_LABEL[item.branch] ?? item.branch,
  })
  info.push({ label: '처리자', value: actor })
  info.push({ label: '처리 시각', value: full })
  if (item.note) {
    info.push({ label: '메모', value: item.note })
  }

  return {
    id: item.id,
    time,
    date,
    type,
    source,
    action,
    prefix,
    target,
    result,
    tag: item.source === 'auto' ? { label: '자동', tone: 'neutral' } : undefined,
    actor,
    detail: {
      sourceLabel: item.source === 'dictionary' ? '별칭' : '원천 표기',
      after,
      info,
    },
  }
}

const inTab = (entry: ChangeLogEntry, tab: ChangeLogTab) => {
  if (tab === 'all') return true
  return entry.source === tab
}

/** 관리자 처리 내역 — GET /api/v1/admin/changes 커서 페이지네이션 연동 */
export function useChangesData(pageSize = DEFAULT_PAGE_SIZE, limit = 100) {
  const session = useQuerySession()
  const result = useInfiniteQuery(dashboardQueries.changesInfinite(session, limit))

  const entries = useMemo(() => {
    const seen = new Set<string>()
    const merged: ChangeLogEntry[] = []
    for (const page of result.data?.pages ?? []) {
      for (const item of page?.changes ?? []) {
        if (seen.has(item.id)) continue
        seen.add(item.id)
        merged.push(mapChangeItem(item))
      }
    }
    return merged
  }, [result.data])

  const isDenied = Boolean(result.data?.pages.some((page) => page === null))

  const [tab, setTab] = useState<ChangeLogTab>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const counts = useMemo(
    () =>
      Object.fromEntries(
        (['all', 'review', 'alias', 'master'] as const).map((t) => [
          t,
          entries.filter((e) => inTab(e, t)).length,
        ]),
      ) as Record<ChangeLogTab, number>,
    [entries],
  )

  const q = query.trim().toLowerCase()
  const filtered = useMemo(() => {
    return entries.filter(
      (e) =>
        inTab(e, tab) &&
        (!q || [e.target, e.result, e.actor, e.prefix ?? ''].join(' ').toLowerCase().includes(q)),
    )
  }, [entries, tab, q])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageStart = (currentPage - 1) * pageSize

  // 마지막 쪽에 오면 서버 다음 묶음을 이어서 불러옴 (더 보기 버튼 대신).
  // 같은 탭 · 검색에서 맞는 기록 수가 그대로면 다시 안 부름. 맞는 기록이 없는 탭을 열 때
  // 이력을 끝까지 받지 않게 (오래된 기록까지 찾는 건 서버가 탭 · 검색어를 받으면, #132)
  // 다시 조회 중일 때는 기다림 (fetchNextPage가 진행 중인 재조회를 취소하면 새 처리 건이 안 들어옴).
  // 어느 요청이든 실패하면 멈춤 (최신 묶음 재조회 실패를 다음 묶음 성공이 덮지 않게)
  const { fetchStatus, hasNextPage, isFetchingNextPage, isFetchNextPageError, isSuccess } = result
  const { fetchNextPage, refetch } = result
  const atLastPage = currentPage >= totalPages
  const autoKey = `${tab}\u0000${q}\u0000${filtered.length}`
  const triedKeyRef = useRef<string | null>(null)
  useEffect(() => {
    if (!atLastPage || !hasNextPage || fetchStatus !== 'idle' || !isSuccess) return
    if (triedKeyRef.current === autoKey) return
    triedKeyRef.current = autoKey
    void fetchNextPage({ cancelRefetch: false })
  }, [atLastPage, hasNextPage, fetchStatus, isSuccess, autoKey, fetchNextPage])

  // 자동 조회가 멈춘 뒤 마지막 쪽에서 다음을 누르면 한 묶음 더 (같은 검색으로 더 오래된 기록 찾기)
  // 누른 쪽 번호를 남겨 둠 → 받은 뒤 새 쪽이 생기면 그 쪽으로 (없으면 지금 쪽 그대로)
  const canLoadMore = Boolean(hasNextPage) && fetchStatus === 'idle'
  const loadNextBatch = (nextPage: number) => {
    if (!canLoadMore) return
    triedKeyRef.current = autoKey
    setPage(nextPage)
    void fetchNextPage({ cancelRefetch: false })
  }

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
    setPage: (p: number) => {
      if (p > totalPages) loadNextBatch(p)
      else setPage(p)
    },
    totalPages,
    pageStart,
    pageItems: isDenied ? [] : filtered.slice(pageStart, pageStart + pageSize),
    filteredCount: filtered.length,
    /** 한 번이라도 목록을 받음 (0건 응답도). 그 뒤 실패는 갱신 실패로 봄 */
    hasLoaded: result.data !== undefined,
    // 권한이 없어졌으면 받아 둔 기록 · 상세를 감추고 표 안 안내만
    selected: isDenied ? null : (entries.find((e) => e.id === selectedId) ?? null),
    select: setSelectedId,
    clearSelection: () => setSelectedId(null),
    hasMore: Boolean(hasNextPage),
    canLoadMore,
    isLoadingMore: isFetchingNextPage,
    isPending: result.isPending,
    isError: result.isError,
    isDenied,
    isRetrying: result.isFetching,
    // 이전 내역에서 실패했으면 그 묶음부터 다시 부름 (받아 둔 묶음을 처음부터 다시 받지 않게)
    retry: () => void (isFetchNextPageError ? fetchNextPage : refetch)({ cancelRefetch: false }),
  }
}
