import { cn } from '@/common/utils/cn'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  count?: number
}

interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Small = User1 필터 패널용 (탭이 폭을 나눠 가짐) */
  size?: 'default' | 'small'
  /** 탭이 폭을 나눠 갖고 글자는 가운데 (Small은 늘 이렇게). 예: 결과 화면 오른쪽 패널의 필터 · 결과 인물 */
  stretch?: boolean
  'aria-label'?: string
  className?: string
}

/**
 * Figma Segmented Item (267:58)를 묶은 회색 탭 그룹.
 * 묶음: bg/subtle, 패딩 3, 간격 2, 라운드 10
 */
export default function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = 'default',
  stretch = false,
  className,
  ...rest
}: SegmentedProps<T>) {
  const isSmall = size === 'small'

  return (
    <div
      role="group"
      aria-label={rest['aria-label']}
      className={cn('inline-flex w-fit gap-0.5 rounded-control bg-subtle p-0.75', className)}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              'group flex items-center gap-1.25 overflow-hidden rounded-md px-3 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-focus',
              (isSmall || stretch) && 'flex-1 justify-center',
              selected ? 'bg-surface shadow-raised' : 'hover:bg-surface/60',
            )}
          >
            <span
              className={cn(
                'max-w-27.5 truncate',
                isSmall
                  ? selected
                    ? 'text-small-strong text-primary'
                    : 'text-small-medium text-secondary group-hover:text-primary'
                  : selected
                    ? 'text-body-strong text-primary'
                    : 'text-body-medium text-secondary group-hover:text-primary',
              )}
            >
              {option.label}
            </span>
            {option.count !== undefined && (
              <span
                className={cn(
                  isSmall ? 'text-badge' : 'text-small-medium',
                  selected ? 'text-brand' : 'text-placeholder',
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
