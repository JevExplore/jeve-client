import { useId, useMemo } from 'react'

import { byRecent, useHistoryStore } from '@/features/history'

import RecentSearchCard from './RecentSearchCard'

/** 보여 주는 카드 수 (Figma 한 줄). 전체 기록은 사이드바 질문 기록에서 봄 */
const RECENT_COUNT = 3

/** Figma Recent (67:166) — 최근 질문 카드 3개 */
export default function RecentSearches() {
  const records = useHistoryStore((state) => state.records)
  const headingId = useId()
  const recent = useMemo(() => [...records].sort(byRecent).slice(0, RECENT_COUNT), [records])

  if (recent.length === 0) return null

  return (
    <section aria-labelledby={headingId} className="flex w-full flex-col gap-3">
      <h2 id={headingId} className="truncate text-label-strong text-primary">
        최근 검색
      </h2>
      <div className="grid grid-cols-3 gap-3">
        {recent.map((record) => (
          <RecentSearchCard key={record.id} record={record} />
        ))}
      </div>
    </section>
  )
}
