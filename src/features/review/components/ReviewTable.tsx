import type { ReactNode, Ref } from 'react'

import { Pagination } from '@/common/components'
import { cn } from '@/common/utils/cn'

import { ROW_EXIT_MS } from '../hooks/useReviewQueue'
import type { ReviewItem } from '../types'
import { reviewKey, versionKey } from '../utils'
import ReviewRow from './ReviewRow'

interface ReviewTableProps {
  /** 표 위 탭 · 필터 줄 */
  toolbar: ReactNode
  /** 표 높이에 맞는 행 수를 재는 목록 */
  listRef: Ref<HTMLUListElement>
  items: ReviewItem[]
  selectedKey: string | null
  /** 처리돼서 사라지는 중인 행 */
  leavingKey: string | null
  showType: boolean
  onSelect: (key: string) => void
  total: number
  pageStart: number
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}

/** 검토 대기 표 — 열 이름 · 행 · 아래 페이지 이동 */
export default function ReviewTable({
  toolbar,
  listRef,
  items,
  selectedKey,
  leavingKey,
  showType,
  onSelect,
  total,
  pageStart,
  page,
  totalPages,
  onPageChange,
}: ReviewTableProps) {
  const range = total === 0 ? '0건' : `${total}건 중 ${pageStart + 1}–${pageStart + items.length}`

  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-lg border border-subtle bg-surface px-4 pt-3.5 pb-3 shadow-raised">
      {toolbar}

      <div
        aria-hidden
        className="flex gap-3.5 rounded-control bg-page py-2.25 pr-3.5 pl-11.5 text-small-medium text-placeholder"
      >
        <span className="w-37.5 shrink-0">인물</span>
        <span className="min-w-0 flex-1">원천 표기</span>
        <span className="w-50 shrink-0">Jev 후보</span>
        <span className="w-23 shrink-0">확신도</span>
      </div>

      <ul ref={listRef} className="min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto">
        {items.map((item) => {
          const key = reviewKey(item)
          const leaving = versionKey(item) === leavingKey
          return (
            // 처리한 행은 옅어지며 높이가 0으로 접힘 (grid 행 높이 1fr → 0fr)
            <li
              key={key}
              // 카드 버전. 상세 패널 제출 단축키가 포커스한 행이 열린 카드인지 볼 때 씀
              data-row={versionKey(item)}
              inert={leaving}
              style={{ transitionDuration: `${ROW_EXIT_MS}ms` }}
              className={cn(
                'grid transition-[grid-template-rows,opacity] ease-out motion-reduce:transition-none',
                leaving ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr]',
              )}
            >
              <div className="overflow-hidden">
                <ReviewRow
                  item={item}
                  selected={key === selectedKey}
                  showType={showType}
                  onSelect={() => onSelect(key)}
                />
              </div>
            </li>
          )
        })}
        {items.length === 0 && (
          <li className="py-16 text-center text-body text-placeholder">검토할 항목이 없어요.</li>
        )}
      </ul>

      <footer className="flex items-center justify-between pt-3">
        <span className="text-small text-placeholder">{range}</span>
        <Pagination page={page} totalPages={totalPages} onChange={onPageChange} />
      </footer>
    </section>
  )
}
