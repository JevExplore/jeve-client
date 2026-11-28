import { CONFIDENCE_DOT_CLASS, CONFIDENCE_LABEL, getConfidenceLevel } from '@/common/types/review'
import { cn } from '@/common/utils/cn'

/** 점 + 높음 · 중간 · 낮음 + 퍼센트 */
export default function ConfidenceLabel({ score }: { score: number }) {
  const level = getConfidenceLevel(score)
  return (
    <span className="flex items-center gap-1.5">
      <span
        aria-hidden
        className={cn('size-2 shrink-0 rounded-full', CONFIDENCE_DOT_CLASS[level])}
      />
      <span className="text-small-strong text-primary">{CONFIDENCE_LABEL[level]}</span>
      <span className="text-small text-placeholder">{Math.round(score)}%</span>
    </span>
  )
}
