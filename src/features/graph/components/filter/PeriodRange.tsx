import { useId, useState } from 'react'

import { cn } from '@/common/utils/cn'

import { yearMonthSchema, type Filters } from '../../types'

type Period = Filters['period']

interface PeriodRangeProps {
  value: Period
  onChange: (period: Period) => void
}

/** 입력을 검사해 맞으면 기간, 아니면 보여줄 오류 */
function parsePeriod(draft: Period): { period: Period } | { error: string } {
  const from = yearMonthSchema.safeParse(draft.from)
  const to = yearMonthSchema.safeParse(draft.to)
  if (!from.success) return { error: from.error.issues[0]!.message }
  if (!to.success) return { error: to.error.issues[0]!.message }
  // YYYY.MM 형식이라 글자 비교가 곧 날짜 비교
  if (from.data > to.data) return { error: '시작이 끝보다 늦어요.' }
  return { period: { from: from.data, to: to.data } }
}

/**
 * Figma 기간 (82:431) — YYYY.MM ~ YYYY.MM
 * 칸을 벗어나거나 Enter를 누르면 검사해서 맞을 때만 반영
 */
export default function PeriodRange({ value, onChange }: PeriodRangeProps) {
  const [draft, setDraft] = useState(value)
  const [error, setError] = useState<string>()
  const errorId = useId()

  // 초기화 등으로 바깥 값이 바뀌면 입력도 맞춤
  const [synced, setSynced] = useState(value)
  if (synced !== value) {
    setSynced(value)
    setDraft(value)
    setError(undefined)
  }

  const commit = () => {
    const result = parsePeriod(draft)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(undefined)
    if (result.period.from !== value.from || result.period.to !== value.to) onChange(result.period)
  }

  const field = (key: keyof Period, label: string) => (
    <input
      value={draft[key]}
      onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
      onBlur={commit}
      onKeyDown={(event) => event.key === 'Enter' && commit()}
      inputMode="numeric"
      maxLength={7}
      placeholder="YYYY.MM"
      aria-label={label}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
      className={cn(
        'min-w-0 flex-1 rounded-md border bg-surface px-2.5 py-1.75 text-body text-primary outline-none placeholder:text-placeholder focus:border-focus',
        error ? 'border-error' : 'border-default',
      )}
    />
  )

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        {field('from', '기간 시작')}
        <span aria-hidden className="text-body text-secondary">
          ~
        </span>
        {field('to', '기간 끝')}
      </div>
      {error && (
        <p id={errorId} className="text-caption text-error">
          {error}
        </p>
      )}
    </div>
  )
}
