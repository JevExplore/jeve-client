import Icon from '@/common/components/Icon/Icon'
import { cn } from '@/common/utils/cn'

interface PaginationProps {
  /** 1부터 시작 */
  page: number
  totalPages: number
  onChange: (page: number) => void
  /** 모든 버튼을 막음 (예: 새 목록을 받는 동안 앞 목록의 번호를 누르지 못하게) */
  disabled?: boolean
  /** 마지막 쪽 뒤에 아직 안 불러온 내용이 있음 — 다음 버튼을 켜 두고 page + 1로 onChange (쪽이 하나뿐이어도 보임) */
  hasMore?: boolean
  className?: string
}

const ITEM =
  'flex size-8 items-center justify-center overflow-hidden rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'
const DEFAULT_ITEM =
  'border border-default bg-surface text-primary enabled:hover:border-strong enabled:hover:bg-surface-hover'

/** 현재 페이지 주변 최대 5개 번호 */
function visiblePages(page: number, totalPages: number) {
  const start = Math.max(1, Math.min(page - 2, totalPages - 4))
  const end = Math.min(totalPages, start + 4)
  return Array.from({ length: end - start + 1 }, (_, i) => start + i)
}

/** Figma Pagination Item (267:71) — 32×32, 현재 페이지는 SK Red */
export default function Pagination({
  page,
  totalPages,
  onChange,
  disabled = false,
  hasMore = false,
  className,
}: PaginationProps) {
  if (totalPages <= 1 && !hasMore) return null

  return (
    <nav
      aria-label="페이지"
      className={cn(
        'flex items-center gap-1.5 transition-opacity',
        disabled && 'opacity-60',
        className,
      )}
    >
      <button
        type="button"
        aria-label="이전 페이지"
        disabled={disabled || page <= 1}
        onClick={() => onChange(page - 1)}
        className={cn(ITEM, DEFAULT_ITEM, 'text-icon-default disabled:text-disabled')}
      >
        <Icon name="chevron-left" size={16} />
      </button>

      {visiblePages(page, totalPages).map((p) => {
        const current = p === page
        return (
          <button
            key={p}
            type="button"
            aria-current={current ? 'page' : undefined}
            disabled={disabled}
            onClick={() => onChange(p)}
            className={cn(
              ITEM,
              'text-small-strong',
              current
                ? 'bg-action-primary text-on-brand enabled:hover:bg-action-primary-hover'
                : DEFAULT_ITEM,
            )}
          >
            {p}
          </button>
        )
      })}

      <button
        type="button"
        aria-label="다음 페이지"
        disabled={disabled || (page >= totalPages && !hasMore)}
        onClick={() => onChange(page + 1)}
        className={cn(ITEM, DEFAULT_ITEM, 'text-icon-default disabled:text-disabled')}
      >
        <Icon name="chevron-right" size={16} />
      </button>
    </nav>
  )
}
