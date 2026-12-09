import { Link } from 'react-router'

import { Icon } from '@/common/components'
import { formatMonthDay } from '@/common/utils/date'
import type { QuestionRecord } from '@/features/history'
import { searchResultPath } from '@/router/paths'

/** Figma Recent Search Card (67:171) — 아이콘 · 질문(두 줄까지) · 결과 인원 · 날짜 */
export default function RecentSearchCard({ record }: { record: QuestionRecord }) {
  const result = record.resultCount === undefined ? '결과 확인 중' : `결과 ${record.resultCount}명`

  return (
    <Link
      to={searchResultPath(record.id)}
      className="flex min-w-0 flex-col gap-3 rounded-lg border border-subtle bg-surface p-4 transition-colors hover:border-strong focus-visible:outline-2 focus-visible:outline-focus"
    >
      <span className="flex size-8 items-center justify-center rounded-full border border-black bg-transparent text-icon-brand">
        <Icon name="graph" size={18} />
      </span>
      <span className="line-clamp-2 text-label-nav text-primary">{record.question}</span>
      <span className="truncate text-small text-secondary">
        {result} · {formatMonthDay(new Date(record.askedAt))}
      </span>
    </Link>
  )
}
