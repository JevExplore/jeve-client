import type { ReactNode, Ref } from 'react'

import { DropdownButton, Pagination, Segmented, type SegmentedOption } from '@/common/components'

import type { ChangeLogTab } from '../hooks/useChangesData'
import type { ChangeLogEntry } from '../types'
import ChangeLogRow from './ChangeLogRow'

interface ChangeLogTableProps {
  /** 표 높이에 맞는 행 수를 재는 목록 */
  listRef: Ref<HTMLUListElement>
  tab: ChangeLogTab
  onTabChange: (tab: ChangeLogTab) => void
  counts: Record<ChangeLogTab, number>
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
  failure,
  notice,
}: ChangeLogTableProps) {
  // 못 받았으면 탭 숫자를 숨김 (다른 표와 같음)
  const failed = failure !== undefined
  const tabs: SegmentedOption<ChangeLogTab>[] = [
    { value: 'all', label: '전체', count: failed ? undefined : counts.all },
    { value: 'review', label: '검토 승인', count: failed ? undefined : counts.review },
    { value: 'alias', label: '별칭 사전', count: failed ? undefined : counts.alias },
    { value: 'master', label: '마스터 데이터', count: failed ? undefined : counts.master },
  ]
  const range = total === 0 ? '0건' : `${total}건 중 ${pageStart + 1}–${pageStart + items.length}`

  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-lg border border-subtle bg-surface px-4 pt-3.5 pb-3 shadow-raised">
      <div className="flex items-center gap-2 pb-3">
        <Segmented aria-label="처리 출처" options={tabs} value={tab} onChange={onTabChange} />
        {/* TODO: 기간 · 유형 · 처리자 필터 내용이 정해지면 드롭다운 연결 */}
        <DropdownButton label="오늘" />
        <DropdownButton label="유형" />
        <DropdownButton label="처리자" />
      </div>
      {notice}

      <div
        aria-hidden
        className="flex gap-3.5 rounded-control bg-page px-3.5 py-2.25 text-small-medium text-placeholder"
      >
        <span className="w-20 shrink-0">처리 일시</span>
        <span className="w-24 shrink-0">유형</span>
        <span className="min-w-0 flex-1">내용</span>
        <span className="w-16 shrink-0 text-center">처리</span>
        <span className="w-16 shrink-0">처리자</span>
      </div>

      <ul ref={listRef} className="min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto">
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
        {failure === undefined && items.length === 0 && (
          <li className="py-16 text-center text-body text-placeholder">
            {isLoadingMore
              ? '이전 내역을 불러오는 중…'
              : hasMore
                ? '지금까지 불러온 내역에 일치하는 기록이 없어요. 아래 다음 버튼을 누르면 더 오래된 내역에서 찾아요.'
                : '처리한 기록이 없어요.'}
          </li>
        )}
      </ul>

      {/* 못 받았으면 개수 · 페이지 이동을 숨김 (다른 표와 같음) */}
      {!failed && (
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
