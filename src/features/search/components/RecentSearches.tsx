import { useId, useMemo, useState } from 'react'

import { byRecent, useHistoryStore } from '@/features/history'

import RecentSearchCard from './RecentSearchCard'

/** 처음에 보여 주는 카드 수 (Figma 한 줄) */
const PREVIEW_COUNT = 3

/** Figma Recent (67:166) — 최근 질문 카드. '모두 보기'로 전체를 펼침 */
export default function RecentSearches() {
  const records = useHistoryStore((state) => state.records)
  const [showAll, setShowAll] = useState(false)
  const headingId = useId()
  const sorted = useMemo(() => [...records].sort(byRecent), [records])

  if (sorted.length === 0) return null
  const visible = showAll ? sorted : sorted.slice(0, PREVIEW_COUNT)

  return (
    <section aria-labelledby={headingId} className="flex w-full flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <h2 id={headingId} className="truncate text-label-strong text-primary">
          최근 검색
        </h2>
        {sorted.length > PREVIEW_COUNT && (
          <button
            type="button"
            aria-expanded={showAll}
            onClick={() => setShowAll((open) => !open)}
            className="shrink-0 rounded-xs text-body-medium text-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-focus"
          >
            {showAll ? '접기' : '모두 보기'}
          </button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {visible.map((record) => (
          <RecentSearchCard key={record.id} record={record} />
        ))}
      </div>
    </section>
  )
}
