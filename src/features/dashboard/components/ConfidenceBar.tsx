import { cn } from '@/common/utils/cn'

import type { ConfidenceDistribution } from '../types'

const SEGMENTS = [
  { key: 'high', className: 'bg-data-positive' },
  { key: 'medium', className: 'bg-data-caution' },
  { key: 'low', className: 'bg-data-negative' },
] as const

/** 신뢰도 높음 · 중간 · 낮음 건수를 비율로 나눈 막대 */
export default function ConfidenceBar({ confidence }: { confidence: ConfidenceDistribution }) {
  const label = `신뢰도 높음 ${confidence.high}건, 중간 ${confidence.medium}건, 낮음 ${confidence.low}건`

  return (
    <div role="img" aria-label={label} className="flex h-2 w-full gap-0.5">
      {SEGMENTS.filter((s) => confidence[s.key] > 0).map((s) => (
        <span
          key={s.key}
          className={cn('rounded-full', s.className)}
          style={{ flexGrow: confidence[s.key] }}
        />
      ))}
    </div>
  )
}
