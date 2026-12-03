import type { ReactNode, Ref } from 'react'

import { Pagination, Segmented, type SegmentedOption } from '@/common/components'
import { useShowAfter } from '@/common/hooks/useShowAfter'
import { REVIEW_TYPE_LABEL } from '@/common/types/review'

import type { ReviewTab } from '../../hooks/useReviewQueue'
import type { ChangeRequestItem } from '../../types'
import ChangeRequestRow from './ChangeRequestRow'
import ChangeRequestSkeletonRows from './ChangeRequestSkeletonRows'

/** 이만큼(ms) 넘게 걸릴 때만 스켈레톤을 보임 (검토 대기 표와 같음) */
const SKELETON_DELAY_MS = 200

interface ChangeRequestTableProps {
  /** 목록을 처음 불러오는 중. 행 자리에 스켈레톤, 탭 숫자 · 아래 개수 · 페이지 이동은 숨김 */
  loading: boolean
  /** 목록을 못 받음 (처음 불러오기 실패 · 권한 없음). 표 틀은 그대로 두고 행 자리에 이 문구를 보임 */
  failure?: ReactNode
  /** 이미 받은 목록은 보이는데 다시 받기가 실패함 — 열 이름 위에 (ReloadFailedAlert) */
  notice?: ReactNode
  /** 표 높이에 맞는 행 수를 재는 목록 */
  listRef: Ref<HTMLUListElement>
  tab: ReviewTab
  onTabChange: (tab: ReviewTab) => void
  counts: Record<ReviewTab, number>
  items: ChangeRequestItem[]
  total: number
  pageStart: number
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}

/** Figma User2 / 수정 요청 (511:6765) — 유형 탭 · 열 이름 · 행 · 아래 페이지 이동 */
export default function ChangeRequestTable({
  loading,
  failure,
  notice,
  listRef,
  tab,
  onTabChange,
  counts,
  items,
  total,
  pageStart,
  page,
  totalPages,
  onPageChange,
}: ChangeRequestTableProps) {
  const showSkeleton = useShowAfter(loading, SKELETON_DELAY_MS)
  // 처음 불러오는 중이거나 못 받았으면 숫자 · 페이지 이동을 숨기고 탭을 못 누름
  const blocked = loading || failure !== undefined
  const range = total === 0 ? '0건' : `${total}건 중 ${pageStart + 1}–${pageStart + items.length}`
  const tabs: SegmentedOption<ReviewTab>[] = (['all', 'project', 'role', 'tech'] as const).map(
    (value) => ({
      value,
      label: value === 'all' ? '전체' : REVIEW_TYPE_LABEL[value],
      count: blocked ? undefined : counts[value],
    }),
  )

  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-lg border border-subtle bg-surface px-4 pt-3.5 pb-3 shadow-raised">
      {/* 처음 불러오는 중 · 못 받았을 때는 모양만 보이고 누를 수 없음 */}
      <div inert={blocked} className="flex items-center pb-3">
        <Segmented aria-label="검토 유형" options={tabs} value={tab} onChange={onTabChange} />
      </div>
      {notice}

      {/* 원천 표기 · 보낸 메모는 남은 폭을 반씩 나누고, 넓으면 원천 표기는 220px에서 멈춤 (나머지는 메모) */}
      <div
        aria-hidden
        className="flex gap-3.5 rounded-control bg-page px-3.5 py-2.25 text-small-medium text-placeholder"
      >
        <span className="w-37.5 shrink-0">인물</span>
        <span className="max-w-55 min-w-0 flex-1">원천 표기</span>
        <span className="min-w-0 flex-1">보낸 메모</span>
        <span className="w-23 shrink-0">보낸 사람</span>
      </div>

      {/* 늘 그려 두고 글자만 바꿔야 바뀔 때 바로 읽힘 (스켈레톤은 aria-hidden) */}
      <p role="status" className="sr-only">
        {showSkeleton ? '수정 요청 목록을 불러오는 중이에요.' : ''}
      </p>

      <ul
        ref={listRef}
        aria-label="수정 요청"
        aria-busy={loading}
        className="min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto"
      >
        {showSkeleton && <ChangeRequestSkeletonRows />}
        {items.map((item) => (
          // data-row: 표 높이에 맞는 행 수를 잴 때 씀 (useFitRowCount)
          <li key={item.taskId} data-row={item.taskId}>
            <ChangeRequestRow item={item} showType={tab === 'all'} />
          </li>
        ))}
        {failure !== undefined && (
          <li className="flex h-full flex-col items-center justify-center gap-3 py-16 text-body text-placeholder">
            {failure}
          </li>
        )}
        {!blocked && items.length === 0 && (
          <li className="py-16 text-center text-body text-placeholder">
            수정을 요청한 항목이 없어요.
          </li>
        )}
      </ul>

      {!blocked && (
        <footer className="flex items-center justify-between pt-3">
          <span className="text-small text-placeholder">{range}</span>
          <Pagination page={page} totalPages={totalPages} onChange={onPageChange} />
        </footer>
      )}
    </section>
  )
}
