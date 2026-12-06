import { useEffect, useMemo, useRef, useState } from 'react'
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'

import type { ChangeCounts, ChangeItem } from '@/api/dashboard'
import { dashboardQueries, type ChangesFilter } from '@/api/query-keys'
import { useDebouncedValue } from '@/common/hooks/useDebouncedValue'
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

/** 시각(ms)을 한국 시간 ISO 문자열로 (서버 since용, 예: 2026-12-06T00:00:00+09:00) */
function toKstIso(ms: number) {
  return new Date(ms + KST_OFFSET_MS).toISOString().replace(/\.\d{3}Z$/, '+09:00')
}

/** 탭 → 서버 출처. 검토 승인 탭은 User2 결정과 자동 확정을 같이 봄 (mapSource와 같은 묶음) */
const TAB_SOURCES: Record<ChangeLogTab, string[] | undefined> = {
  all: undefined,
  review: ['review', 'auto'],
  alias: ['dictionary'],
  master: ['master'],
}

/** 서버 출처별 건수 → 탭 숫자. 마스터는 정규화 서버가 아직 모르면 없음 */
function tabCounts(counts: ChangeCounts): Partial<Record<ChangeLogTab, number>> {
  return {
    all: counts.all,
    review: counts.review + counts.auto,
    alias: counts.dictionary,
    master: counts.master,
  }
}

/** 검색어 입력이 멈추고 서버에 묻기까지 (ms) */
const QUERY_DEBOUNCE_MS = 300

/** 서버 검색어 최대 길이 */
const MAX_QUERY_LENGTH = 100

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
  // 관리자 마스터 추가(jeve-jev#78)도 '추가'
  if (action === 'alias_add' || action === 'master_create') return 'add'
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
            : item.action === 'master_create'
              ? '마스터 추가'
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
                : item.source === 'master'
                  ? '마스터 추가'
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
    actorKind: resolveActorKind(item),
    detail: {
      sourceLabel:
        item.source === 'dictionary'
          ? '별칭'
          : item.source === 'master'
            ? '추가한 이름'
            : '원천 표기',
      after,
      info,
    },
  }
}

/**
 * 관리자 처리 내역 — GET /api/v1/admin/changes 커서 페이지네이션 연동.
 * 탭 · 기간 · 검색어는 서버가 거르고(#132) 탭 숫자도 서버 건수. 유형 · 처리자 갈래는 서버가 아직 안 받아서 받은 기록 안에서 거름
 */
export function useChangesData(pageSize = DEFAULT_PAGE_SIZE, limit = 100) {
  const session = useQuerySession()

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

  // 기간 시작은 한국 시간 0시라 하루 동안 같은 값 (1분마다 다시 묻지 않음)
  const since = periodStart(filters.period, now)
  // 100자로 자를 때 이모지 반쪽이 남으면 주소 인코딩이 깨져서 지움 (마스터 검색과 같음)
  const trimmedQuery = query
    .trim()
    .slice(0, MAX_QUERY_LENGTH)
    .replace(/[\uD800-\uDBFF]$/, '')
    .trimEnd()
  const q = useDebouncedValue(trimmedQuery, QUERY_DEBOUNCE_MS)
  const serverFilter = useMemo<ChangesFilter>(
    () => ({
      source: TAB_SOURCES[tab],
      since: since === null ? undefined : toKstIso(since),
      q: q || undefined,
    }),
    [tab, since, q],
  )
  // 조건을 바꾸는 동안 앞 결과(탭 숫자 포함)를 두고 표만 불러오는 중으로
  const result = useInfiniteQuery({
    ...dashboardQueries.changesInfinite(session, serverFilter, limit),
    placeholderData: keepPreviousData,
  })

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

  // 유형 · 처리자 갈래만 여기서 거름 (탭 · 기간 · 검색어는 서버가 이미 거름)
  const localFiltered = filters.type !== 'all' || filters.actor !== 'all'
  const filtered = useMemo(
    () =>
      entries.filter(
        (e) =>
          (filters.type === 'all' || e.type === filters.type) &&
          (filters.actor === 'all' || e.actorKind === filters.actor),
      ),
    [entries, filters.type, filters.actor],
  )

  // 탭 숫자는 서버 건수 (탭만 빼고 기간 · 검색어를 건 전체 수). 유형 · 처리자를 걸었으면
  // 서버 건수에 안 들어가서, 지금 탭만 받은 기록 기준으로 세고 다른 탭 숫자는 비움
  const serverCounts = result.data?.pages[0]?.counts
  // 탭을 바꿔 새로 받는 동안은 받은 기록 기준 숫자를 비움 (앞 탭에서 센 숫자가 새 탭에 붙지 않게)
  const isPlaceholderData = result.isPlaceholderData
  const counts = useMemo<Partial<Record<ChangeLogTab, number>>>(() => {
    if (!localFiltered && serverCounts) return tabCounts(serverCounts)
    if (isPlaceholderData) return {}
    return { [tab]: filtered.length }
  }, [localFiltered, serverCounts, isPlaceholderData, tab, filtered.length])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageStart = (currentPage - 1) * pageSize

  // 마지막 쪽에 오면 서버 다음 묶음을 이어서 불러옴 (더 보기 버튼 대신).
  // 같은 조건에서 맞는 기록 수가 그대로면 다시 안 부름. 유형 · 처리자로 거른 기록이 없을 때
  // 이력을 끝까지 받지 않게 (탭 · 기간 · 검색어는 서버가 거름)
  // 다시 조회 중일 때는 기다림 (fetchNextPage가 진행 중인 재조회를 취소하면 새 처리 건이 안 들어옴).
  // 어느 요청이든 실패하면 멈춤 (최신 묶음 재조회 실패를 다음 묶음 성공이 덮지 않게)
  const { fetchStatus, isFetchingNextPage, isFetchNextPageError, isSuccess } = result
  const hasNextPage = Boolean(result.hasNextPage)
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
    // 조건을 바꿔 새로 받는 동안은 앞 조건의 행을 안 보여 줌 (눌러서 다른 탭 기록을 열지 않게). 탭 숫자만 남김
    pageItems: isDenied || isPlaceholderData ? [] : filtered.slice(pageStart, pageStart + pageSize),
    // 전체 건수는 서버 건수 (안 받은 기록까지). 유형 · 처리자로 거르면 받은 기록 기준
    filteredCount: (!localFiltered && counts[tab]) || filtered.length,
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
    // 조건을 바꿔 새로 받는 동안(앞 결과를 보여 주는 중)도 불러오는 중으로
    isPending: result.isPending || isPlaceholderData,
    isError: result.isError,
    isDenied,
    isRetrying: result.isFetching,
    // 이전 내역에서 실패했으면 그 묶음부터 다시 부름 (받아 둔 묶음을 처음부터 다시 받지 않게)
    retry: () => void (isFetchNextPageError ? fetchNextPage : refetch)({ cancelRefetch: false }),
  }
}
