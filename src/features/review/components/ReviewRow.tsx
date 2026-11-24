import { Avatar, Icon } from '@/common/components'
import { REVIEW_TYPE_LABEL } from '@/common/types/review'
import { cn } from '@/common/utils/cn'

import type { ReviewItem } from '../types'
import ConfidenceLabel from './ConfidenceLabel'

interface ReviewRowProps {
  item: ReviewItem
  selected: boolean
  /** 전체 탭에서는 표기 아래에 유형을 붙여 보여줌 */
  showType: boolean
  onSelect: () => void
}

/** Figma Review Row v2 (123:146) — 표의 한 줄. 누르면 오른쪽 패널에서 검토 */
export default function ReviewRow({ item, selected, showType, onSelect }: ReviewRowProps) {
  const context = showType ? `${REVIEW_TYPE_LABEL[item.type]} · ${item.context}` : item.context

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        'flex w-full items-center gap-3.5 border-b border-subtle px-3.5 py-2.75 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus',
        selected ? 'bg-page' : 'bg-surface hover:bg-surface-hover',
      )}
    >
      {/* 선택 표시 */}
      <span
        aria-hidden
        className={cn(
          'flex size-4.5 shrink-0 items-center justify-center rounded-xs',
          selected ? 'bg-selected text-icon-on-brand' : 'border-thick border-default bg-surface',
        )}
      >
        {selected && <Icon name="check" size={14} />}
      </span>

      <span className="flex w-37.5 shrink-0 items-center gap-2.5">
        <Avatar name={item.person} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body-medium text-primary">{item.person}</span>
          <span className="truncate text-caption text-placeholder">{item.rowCode}</span>
        </span>
      </span>

      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body-strong text-primary">{item.source}</span>
        <span className="truncate text-caption text-placeholder">{context}</span>
      </span>

      <span className="flex w-50 shrink-0 flex-col">
        <span className="truncate text-caption-strong text-secondary">{item.summary.meta}</span>
        <span className="truncate text-body text-primary">{item.summary.label}</span>
      </span>

      <span className="w-23 shrink-0">
        <ConfidenceLabel score={item.confidence} />
      </span>
    </button>
  )
}
