import { useEffect, useMemo, useRef, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'

import type { ChangeItem } from '@/api/dashboard'
import { dashboardQueries } from '@/api/query-keys'
import { useQuerySession } from '@/common/hooks/useQuerySession'
import type { ReviewType } from '@/common/types/review'

import type { ActorKind, ChangeAction, ChangeCode, ChangeLogEntry, ChangeSource } from '../types'

export type ChangeLogTab = 'all' | 'review' | 'alias' | 'master'

/** 기간 필터 — 오늘은 한국 시간 0시부터 */
export type ChangeLogPeriod = 'all' | 'today' | '7d' | '30d'

export interface ChangeLogFilters {
  period: ChangeLogPeriod
  type: 'all' | ReviewType
  /** 처리자 갈래. 'all'이면 전체 */
  actor: 'all' | ActorKind
}

const NO_FILTERS: ChangeLogFilters = { period: 'all', type: 'all', actor: 'all' }

const DAY_MS = 24 * 60 * 60 * 1000
const KST_OFFSET_MS = 9 * 60 * 60 * 1000

/** 기간의 시작 시각 (ms). 전체면 null */
function periodStart(period: ChangeLogPeriod, now: number): number | null {
  if (period === 'all') return null
  // 한국 시간 오늘 0시
  const todayStart = Math.floor((now + KST_OFFSET_MS) / DAY_MS) * DAY_MS - KST_OFFSET_MS
  if (period === 'today') return todayStart
  return todayStart - (period === '7d' ? 6 : 29) * DAY_MS
}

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

function parseTime(iso?: string | null): number | null {
  if (!iso) return null
  const ms = new Date(iso).getTime()
  return Number.isNaN(ms) ? null : ms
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

/** 정규화 엔진이 스스로 별칭을 등록한 기록의 처리자 값 (사람 아이디 아님) */
const ENGINE_ACTOR = 'jev'

function resolveActor(item: ChangeItem): string {
  const named = item.actorName?.trim()
  if (named) return named
  if (item.source === 'auto') return '자동 확정'
  const raw = item.actor?.trim()
  if (!raw) return '시스템'
  if (raw === ENGINE_ACTOR) return '자동 등록'
  if (UUID_RE.test(raw)) return '알 수 없는 관리자'
  return raw
}

/**
 * 사람 · 시스템 갈래. 검토 결정은 늘 관리자 계정(UUID). 자동 확정은 처리자가 없음.
 * 별칭 사전은 관리자가 등록했으면 계정(UUID, 예전 기록은 출처 user2), 엔진이 등록했으면 jev
 */
function resolveActorKind(item: ChangeItem): ActorKind {
  if (item.source === 'review') return 'person'
  if (item.source === 'auto') return 'system'
  const raw = item.actor?.trim() ?? ''
  return item.actorName?.trim() || UUID_RE.test(raw) || raw === 'user2' ? 'person' : 'system'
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
    at: parseTime(item.at),
    type,
    source,
    action,
    prefix,
    target,
    result,
    tag: item.source === 'auto' ? { label: '자동', tone: 'neutral' } : undefined,
    actor,
    actorKind: resolveActorKind(item),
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
  const [filters, setFilters] = useState<ChangeLogFilters>(NO_FILTERS)
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // 기간 기준 시각. 화면을 열어 둔 동안에도 1분마다 갱신 (자정이 지나면 '오늘'이 바뀜)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const since = periodStart(filters.period, now)
  const q = query.trim().toLowerCase()
  // 탭을 뺀 조건 (기간 · 유형 · 처리자 · 검색어) — 탭 숫자도 이 조건으로 셈
  const matched = useMemo(
    () =>
      entries.filter(
        (e) =>
          (since === null || (e.at !== null && e.at >= since)) &&
          (filters.type === 'all' || e.type === filters.type) &&
          (filters.actor === 'all' || e.actorKind === filters.actor) &&
          (!q || [e.target, e.result, e.actor, e.prefix ?? ''].join(' ').toLowerCase().includes(q)),
      ),
    [entries, since, filters.type, filters.actor, q],
  )

  const counts = useMemo(
    () =>
      Object.fromEntries(
        (['all', 'review', 'alias', 'master'] as const).map((t) => [
          t,
          matched.filter((e) => inTab(e, t)).length,
        ]),
      ) as Record<ChangeLogTab, number>,
    [matched],
  )

  const filtered = useMemo(() => matched.filter((e) => inTab(e, tab)), [matched, tab])

  // 기록은 최신순으로 옴. 기간을 골랐고 이미 그 기간보다 오래된 기록까지 받았으면 더 안 불러옴
  const oldestAt = entries.reduce<number | null>(
    (oldest, e) => (e.at !== null && (oldest === null || e.at < oldest) ? e.at : oldest),
    null,
  )
  const coveredPeriod = since !== null && oldestAt !== null && oldestAt < since

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageStart = (currentPage - 1) * pageSize

  // 마지막 쪽에 오면 서버 다음 묶음을 이어서 불러옴 (더 보기 버튼 대신).
  // 같은 탭 · 검색에서 맞는 기록 수가 그대로면 다시 안 부름. 맞는 기록이 없는 탭을 열 때
  // 이력을 끝까지 받지 않게 (오래된 기록까지 찾는 건 서버가 탭 · 검색어를 받으면, #132)
  // 다시 조회 중일 때는 기다림 (fetchNextPage가 진행 중인 재조회를 취소하면 새 처리 건이 안 들어옴).
  // 어느 요청이든 실패하면 멈춤 (최신 묶음 재조회 실패를 다음 묶음 성공이 덮지 않게)
  const { fetchStatus, isFetchingNextPage, isFetchNextPageError, isSuccess } = result
  const hasNextPage = Boolean(result.hasNextPage) && !coveredPeriod
  const { fetchNextPage, refetch } = result
  const atLastPage = currentPage >= totalPages
  const autoKey = [tab, q, filters.period, filters.type, filters.actor, filtered.length].join(
    '\u0000',
  )
  const triedKeyRef = useRef<string | null>(null)
  useEffect(() => {
    if (!atLastPage || !hasNextPage || fetchStatus !== 'idle' || !isSuccess) return
    if (triedKeyRef.current === autoKey) return
    triedKeyRef.current = autoKey
    void fetchNextPage({ cancelRefetch: false })
  }, [atLastPage, hasNextPage, fetchStatus, isSuccess, autoKey, fetchNextPage])

  // 자동 조회가 멈춘 뒤 마지막 쪽에서 다음을 누르면 한 묶음 더 (같은 검색으로 더 오래된 기록 찾기)
  // 누른 쪽 번호를 남겨 둠 → 받은 뒤 새 쪽이 생기면 그 쪽으로 (없으면 지금 쪽 그대로)
  const canLoadMore = hasNextPage && fetchStatus === 'idle'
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
    filters,
    setFilter: <K extends keyof ChangeLogFilters>(key: K, value: ChangeLogFilters[K]) => {
      setFilters((prev) => ({ ...prev, [key]: value }))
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
    hasMore: hasNextPage,
    isFiltered: filters.period !== 'all' || filters.type !== 'all' || filters.actor !== 'all',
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
