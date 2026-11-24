import { Badge } from '@/common/components'
import { REVIEW_TYPE_LABEL } from '@/common/types/review'
import { cn } from '@/common/utils/cn'

import { CHANGE_ACTION_LABEL, CHANGE_ACTION_TONE, type ChangeLogEntry } from '../types'

interface ChangeLogRowProps {
  entry: ChangeLogEntry
  selected: boolean
  onSelect: () => void
}

/** 처리 내역 한 줄 — 일시 · 유형 · 내용 · 처리 · 처리자 */
export default function ChangeLogRow({ entry, selected, onSelect }: ChangeLogRowProps) {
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
      <span className="flex w-20 shrink-0 flex-col gap-px">
        <span className="text-body-medium text-primary">{entry.time}</span>
        <span className="text-caption text-placeholder">{entry.date}</span>
      </span>

      <span className="w-24 shrink-0">
        <Badge>{REVIEW_TYPE_LABEL[entry.type]}</Badge>
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className="truncate text-body-strong text-primary">
          {entry.prefix && (
            <span className="mr-1.5 font-normal text-secondary">{entry.prefix}</span>
          )}
          {entry.target}
        </span>
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-small text-secondary">{entry.result}</span>
          {entry.tag && <Badge tone={entry.tag.tone}>{entry.tag.label}</Badge>}
        </span>
      </span>

      <span className="flex w-16 shrink-0 justify-center">
        <Badge tone={CHANGE_ACTION_TONE[entry.action]}>{CHANGE_ACTION_LABEL[entry.action]}</Badge>
      </span>

      <span className="w-16 shrink-0 truncate text-small text-secondary">{entry.actor}</span>
    </button>
  )
}
