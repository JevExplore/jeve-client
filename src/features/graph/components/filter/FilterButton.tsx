import { Icon } from '@/common/components'

interface FilterButtonProps {
  /** 걸려 있는 조건 수 */
  count: number
  onClick: () => void
}

/** Figma Open Filter (88:636) — 필터 패널을 닫았을 때 그래프 오른쪽 위에 남는 버튼 */
export default function FilterButton({ count, onClick }: FilterButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      // 필터 패널을 닫으면 나타나는 버튼 — 닫기 버튼에 있던 포커스를 이어받음
      autoFocus
      aria-expanded={false}
      aria-label={`필터 열기 · 조건 ${count}개`}
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-subtle bg-surface pr-2.5 pl-3 shadow-float transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
    >
      <Icon name="sliders" className="text-icon-primary" />
      <span className="text-body-medium text-primary">필터</span>
      <span className="flex size-5 items-center justify-center rounded-full bg-action-primary text-caption-strong text-on-brand">
        {count}
      </span>
    </button>
  )
}
