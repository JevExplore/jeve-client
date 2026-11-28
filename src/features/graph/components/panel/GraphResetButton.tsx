import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'

interface GraphResetButtonProps {
  /** 펼치거나 고르거나 질의한 게 있을 때만 켬 */
  canReset: boolean
  onReset: () => void
  className?: string
}

/** 처음으로 — 후속 질문 입력창 오른쪽. 질의 강조·펼친 노드·선택을 처음 그래프로 되돌림 */
export default function GraphResetButton({ canReset, onReset, className }: GraphResetButtonProps) {
  return (
    <button
      type="button"
      onClick={onReset}
      disabled={!canReset}
      className={cn(
        'flex h-13 shrink-0 items-center gap-1.5 rounded-full border border-subtle bg-surface pr-4 pl-3.5 text-body-medium text-primary shadow-floating transition-colors focus-visible:outline-2 focus-visible:outline-focus enabled:hover:bg-surface-hover disabled:text-disabled',
        className,
      )}
    >
      <Icon name="history" size={18} />
      처음으로
    </button>
  )
}
