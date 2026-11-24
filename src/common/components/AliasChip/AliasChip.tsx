import Icon from '@/common/components/Icon/Icon'
import { cn } from '@/common/utils/cn'

interface AliasChipProps {
  children: string
  /** 아직 저장하지 않은 새 별칭 (빨간 점선) */
  isNew?: boolean
  /** 있으면 ✕ 지우기 버튼 */
  onRemove?: () => void
}

/** Figma Alias Chip (113:42) — 별칭 하나. 글자는 200px을 넘으면 … */
export default function AliasChip({ children, isNew = false, onRemove }: AliasChipProps) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-md py-1 pr-2 pl-2.5 text-small-medium',
        isNew
          ? 'border border-dashed border-brand bg-brand-subtle text-brand'
          : 'bg-subtle text-secondary',
      )}
    >
      <span className="max-w-50 truncate" title={children}>
        {children}
      </span>
      {onRemove && (
        <button
          type="button"
          aria-label={`'${children}' 지우기`}
          onClick={onRemove}
          className="flex shrink-0 rounded-xs opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-focus"
        >
          <Icon name="x" size={14} />
        </button>
      )}
    </span>
  )
}
