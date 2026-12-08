import { cn } from '@/common/utils/cn'

export interface TabOption<T extends string> {
  value: T
  label: string
  /** 개수 배지. null이면 아직 모름 (불러오는 중 · 못 받음) — 배지 자리는 두고 '–' */
  count?: number | null
}

interface TabsProps<T extends string> {
  options: TabOption<T>[]
  value: T
  onChange: (value: T) => void
  'aria-label'?: string
  className?: string
}

/** Figma Tab (별칭 사전 위) — 밑줄 탭. 선택하면 빨간 밑줄 + 빨간 개수. 탭이 많아 폭을 넘으면 가로로 스크롤 (스크롤바는 숨김) */
export default function Tabs<T extends string>({
  options,
  value,
  onChange,
  className,
  ...rest
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={rest['aria-label']}
      className={cn('flex [scrollbar-width:none] gap-5.5 overflow-x-auto', className)}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              '-mb-px flex shrink-0 items-center gap-1.5 border-b-2 pt-1 pb-3 transition-colors focus-visible:outline-2 focus-visible:outline-focus',
              selected
                ? 'border-brand text-label-strong text-primary'
                : 'border-transparent text-label-nav text-placeholder hover:text-secondary',
            )}
          >
            <span className="max-w-45 truncate">{option.label}</span>
            {option.count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.75 py-px text-caption-strong',
                  selected ? 'bg-chip-selected text-primary' : 'bg-subtle text-placeholder',
                )}
              >
                {option.count === null ? '–' : option.count.toLocaleString('ko-KR')}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
