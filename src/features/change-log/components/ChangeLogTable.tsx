import type { ReactNode, Ref } from 'react'

import {
  FilterDropdown,
  Pagination,
  Skeleton,
  TABLE_CARD,
  TABLE_ROW,
  TableHead,
  TableTabs,
  type FilterOption,
  type TabOption,
} from '@/common/components'
import { useShowAfter } from '@/common/hooks/useShowAfter'
import { REVIEW_TYPE_LABEL, type ReviewType } from '@/common/types/review'

import type { ChangeLogFilters, ChangeLogPeriod, ChangeLogTab } from '../hooks/useChangesData'
import { ACTOR_KIND_LABEL, type ActorKind, type ChangeLogEntry } from '../types'
import ChangeLogRow from './ChangeLogRow'

/** 응답이 빠르면 뼈대 줄이 번쩍이지 않게 잠깐 뒤에 보임 (다른 표와 같음) */
const SKELETON_DELAY_MS = 200

/** 줄마다 [내용, 결과] 막대 너비. 조금씩 달라야 실제 표처럼 보임 (조합이 겹치지 않게 — 키로 씀) */
const SKELETON_ROWS = [
  ['w-2/5', 'w-1/3'],
  ['w-1/2', 'w-1/4'],
  ['w-1/3', 'w-2/5'],
  ['w-3/5', 'w-1/4'],
  ['w-2/5', 'w-1/4'],
  ['w-1/2', 'w-2/5'],
  ['w-1/3', 'w-1/4'],
  ['w-3/5', 'w-1/3'],
] as const

interface ChangeLogTableProps {
  /** 표 높이에 맞는 행 수를 재는 목록 */
  listRef: Ref<HTMLUListElement>
  tab: ChangeLogTab
  onTabChange: (tab: ChangeLogTab) => void
  /** 첫 응답을 받기 전이면 null (탭 배지 '–') */
  counts: Partial<Record<ChangeLogTab, number>> | null
  filters: ChangeLogFilters
  onFilterChange: <K extends keyof ChangeLogFilters>(key: K, value: ChangeLogFilters[K]) => void
  /** 기간 · 유형 · 처리자 중 하나라도 거르는 중 */
  isFiltered?: boolean
  items: ChangeLogEntry[]
  selectedId: string | null
  onSelect: (id: string) => void
  total: number
  pageStart: number
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  /** 서버에 아직 안 불러온 내역이 있음 */
  hasMore?: boolean
  /** 지금 다음 묶음을 부를 수 있음 (다른 조회 중이 아님) — 마지막 쪽 다음 버튼 */
  canLoadMore?: boolean
  /** 서버에서 다음 묶음을 불러오는 중 */
  isLoadingMore?: boolean
  /** 첫 응답을 받기 전 — 빈 목록 문구 대신 뼈대 줄 */
  loading?: boolean
  /** 목록을 못 받음 (처음 불러오기 실패 · 권한 없음). 표 틀은 그대로 두고 행 자리에 이 문구를 보임 */
  failure?: ReactNode
  /** 이미 받은 목록은 보이는데 다시 받기가 실패함 — 열 이름 위에 (ReloadFailedAlert) */
  notice?: ReactNode
}

/** 처리 내역 표 — 출처 탭 · 필터 · 열 이름 · 행 · 페이지 */
export default function ChangeLogTable({
  listRef,
  tab,
  onTabChange,
  counts,
  filters,
  onFilterChange,
  isFiltered,
  items,
  selectedId,
  onSelect,
  total,
  pageStart,
  page,
  totalPages,
  onPageChange,
  hasMore,
  canLoadMore,
  isLoadingMore,
  loading = false,
  failure,
  notice,
}: ChangeLogTableProps) {
  // 아직 못 받았거나 못 받았으면 탭 숫자는 '–' (다른 표와 같음)
  const failed = failure !== undefined
  const waiting = loading && !failed
  const showSkeleton = useShowAfter(waiting, SKELETON_DELAY_MS)
  const shownCounts = failed ? null : counts
  const tabs: TabOption<ChangeLogTab>[] = [
    { value: 'all', label: '전체', count: shownCounts?.all },
    { value: 'review', label: '검토 승인', count: shownCounts?.review },
    { value: 'alias', label: '별칭 사전', count: shownCounts?.alias },
    { value: 'master', label: '마스터 데이터', count: shownCounts?.master },
  ]
  const periods: FilterOption<ChangeLogPeriod>[] = [
    { value: 'all', label: '전체 기간' },
    { value: 'today', label: '오늘' },
    { value: '7d', label: '최근 7일' },
    { value: '30d', label: '최근 30일' },
  ]
  const types: FilterOption<'all' | ReviewType>[] = [
    { value: 'all', label: '전체 유형' },
    { value: 'project', label: REVIEW_TYPE_LABEL.project },
    { value: 'role', label: REVIEW_TYPE_LABEL.role },
    { value: 'tech', label: REVIEW_TYPE_LABEL.tech },
  ]
  const actorOptions: FilterOption<'all' | ActorKind>[] = [
    { value: 'all', label: '전체' },
    { value: 'person', label: ACTOR_KIND_LABEL.person },
    { value: 'system', label: ACTOR_KIND_LABEL.system },
  ]
  const range = total === 0 ? '0건' : `${total}건 중 ${pageStart + 1}–${pageStart + items.length}`

  return (
    <section className={TABLE_CARD}>
      <TableTabs aria-label="처리 출처" options={tabs} value={tab} onChange={onTabChange}>
        {/* 지금까지 불러온 기록 안에서 거름. 서버가 조건을 받으면 서버에서 거르게 (jeve-server#140) */}
        <FilterDropdown
          label="기간"
          aria-label="기간"
          options={periods}
          value={filters.period}
          onChange={(value) => onFilterChange('period', value)}
        />
        <FilterDropdown
          label="유형"
          aria-label="유형"
          options={types}
          value={filters.type}
          onChange={(value) => onFilterChange('type', value)}
        />
        <FilterDropdown
          label="처리자"
          aria-label="처리자"
          options={actorOptions}
          value={filters.actor}
          onChange={(value) => onFilterChange('actor', value)}
        />
      </TableTabs>
      {notice}

      <TableHead>
        <span className="w-20 shrink-0">처리 일시</span>
        <span className="w-24 shrink-0">유형</span>
        <span className="min-w-0 flex-1">내용</span>
        <span className="w-16 shrink-0 text-center">처리</span>
        <span className="w-16 shrink-0">처리자</span>
      </TableHead>

      {/* 화면 읽기 도구 알림. 늘 그려 두고 글자만 바꿔야 바뀔 때 바로 읽힘 (뼈대 줄은 aria-hidden) */}
      <p role="status" className="sr-only">
        {showSkeleton ? '처리 내역을 불러오는 중이에요.' : ''}
      </p>

      <ul
        ref={listRef}
        aria-busy={waiting}
        className="min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto"
      >
        {showSkeleton &&
          SKELETON_ROWS.map(([content, result]) => (
            // 줄마다 [내용, 결과] 너비 조합이 달라서 키로 씀
            <li key={`${content} ${result}`} aria-hidden className={TABLE_ROW}>
              <span className="flex w-20 shrink-0 flex-col gap-1.5">
                <Skeleton className="h-3 w-10" />
                <Skeleton className="h-2.5 w-14" />
              </span>
              <span className="w-24 shrink-0">
                <Skeleton className="h-5 w-12 rounded-full" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className={`h-3 ${content}`} />
                <Skeleton className={`h-2.5 ${result}`} />
              </span>
              <span className="flex w-16 shrink-0 justify-center">
                <Skeleton className="h-5 w-10 rounded-full" />
              </span>
              <span className="w-16 shrink-0">
                <Skeleton className="h-3 w-10" />
              </span>
            </li>
          ))}
        {items.map((entry) => (
          <li key={entry.id} data-row>
            <ChangeLogRow
              entry={entry}
              selected={entry.id === selectedId}
              onSelect={() => onSelect(entry.id)}
            />
          </li>
        ))}
        {failure !== undefined && (
          <li className="flex h-full flex-col items-center justify-center gap-3 py-16 text-body text-placeholder">
            {failure}
          </li>
        )}
        {!waiting && failure === undefined && items.length === 0 && (
          <li className="py-16 text-center text-body text-placeholder">
            {isLoadingMore
              ? '이전 내역을 불러오는 중…'
              : hasMore
                ? '지금까지 불러온 내역에 일치하는 기록이 없어요. 아래 다음 버튼을 누르면 더 오래된 내역에서 찾아요.'
                : isFiltered
                  ? '조건에 맞는 기록이 없어요.'
                  : '처리한 기록이 없어요.'}
          </li>
        )}
      </ul>

      {/* 못 받았거나 아직 받는 중이면 개수 · 페이지 이동을 숨김 (다른 표와 같음) */}
      {!failed && !waiting && (
        <footer className="flex items-center justify-between pt-3">
          <span className="text-small text-placeholder">
            {range}
            {isLoadingMore && items.length > 0 && ' · 이전 내역 불러오는 중…'}
          </span>
          <Pagination
            page={page}
            totalPages={totalPages}
            hasMore={canLoadMore}
            disabled={isLoadingMore}
            onChange={onPageChange}
          />
        </footer>
      )}
    </section>
  )
}
