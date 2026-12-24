import type { Suggestion } from '@/api/search'
import { cn } from '@/common/utils/cn'

interface SuggestionsProps {
  suggestions: readonly Suggestion[]
  onPick: (suggestion: Suggestion) => void
  /** 화면이 기간을 좁혀 보는 중이면 인원을 안 적음 (서버가 준 인원은 전체 기간 기준) */
  hideTotals?: boolean
  disabled?: boolean
  className?: string
}

/** 결과가 많을 때 — 조건을 하나 더해 좁혀 보는 버튼 */
export default function Suggestions({
  suggestions,
  onPick,
  hideTotals = false,
  disabled = false,
  className,
}: SuggestionsProps) {
  if (suggestions.length === 0) return null
  return (
    <section aria-label="결과 좁히기" className={cn('flex flex-col gap-2', className)}>
      <p className="text-small-medium text-placeholder">이렇게 좁혀 볼 수 있어요</p>
      <ul className="flex flex-wrap gap-1.5">
        {suggestions.map((suggestion) => (
          <li key={suggestion.key} className="max-w-full">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(suggestion)}
              className="flex max-w-full items-center gap-1.5 rounded-full border border-subtle bg-surface px-3 py-1 text-left text-small-medium text-secondary transition-colors focus-visible:outline-2 focus-visible:outline-focus enabled:hover:border-strong enabled:hover:text-primary disabled:opacity-50"
            >
              <span className="min-w-0 break-keep">{suggestion.label}</span>
              {!hideTotals && (
                <span className="shrink-0 text-small-strong text-primary">
                  {suggestion.total}명
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
