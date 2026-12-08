import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'

interface GraphExpandToggleProps {
  /** 켜져 있으면 노드를 누를 때 연결된 대상을 펼침 (꺼져 있으면 선택 · 강조만) */
  active: boolean
  onToggle: () => void
  className?: string
}

/** 펼치기 모드 — 뒤로 · 처음으로 왼쪽. 켜 둔 상태에서 노드를 누르면 연결된 이웃이 펼쳐짐 */
export default function GraphExpandToggle({ active, onToggle, className }: GraphExpandToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      aria-label={active ? '펼치기 끄기' : '펼치기 켜기'}
      title={
        active
          ? '펼치기 켜짐 — 노드를 누르면 연결이 펼쳐져요 (다시 누르면 끔)'
          : '켜면 노드를 누를 때 연결이 펼쳐져요'
      }
      className={cn(
        'flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full border pr-3 pl-2.5 text-small-medium whitespace-nowrap shadow-floating transition-colors focus-visible:outline-2 focus-visible:outline-focus @max-lg:w-9 @max-lg:justify-center @max-lg:p-0',
        active
          ? 'border-focus bg-selected text-on-brand hover:opacity-95'
          : 'border-subtle bg-surface text-primary hover:bg-surface-hover',
        className,
      )}
    >
      <Icon name="plus" size={14} />
      <span className="@max-lg:sr-only">펼치기</span>
    </button>
  )
}
