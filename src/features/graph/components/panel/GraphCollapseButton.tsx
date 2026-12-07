import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'

interface GraphCollapseButtonProps {
  /** 고른 노드에서 펼쳐 둔 게 있을 때만 켬 */
  canCollapse: boolean
  onCollapse: () => void
  className?: string
}

/** 접기 — 뒤로 오른쪽. 고른 노드를 눌러 펼친 것(그 아래로 더 펼친 것까지)을 다시 닫음 (뒤로 버튼과 같은 모양) */
export default function GraphCollapseButton({
  canCollapse,
  onCollapse,
  className,
}: GraphCollapseButtonProps) {
  return (
    <button
      type="button"
      onClick={onCollapse}
      disabled={!canCollapse}
      aria-label="고른 노드에서 펼친 것 접기"
      title="고른 노드에서 펼친 것 접기"
      className={cn(
        'flex h-9 shrink-0 items-center gap-1 rounded-full border border-subtle bg-surface pr-3 pl-2 text-small-medium whitespace-nowrap text-primary shadow-floating transition-colors focus-visible:outline-2 focus-visible:outline-focus enabled:hover:bg-surface-hover disabled:text-disabled @max-lg:w-9 @max-lg:justify-center @max-lg:p-0',
        className,
      )}
    >
      <Icon name="minus" size={14} />
      <span className="@max-lg:sr-only">접기</span>
    </button>
  )
}
