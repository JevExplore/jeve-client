import { Icon, type IconName } from '@/common/components'

interface PanelOpenButtonProps {
  icon: IconName
  /** 필터 · 결과 인물 */
  label: string
  /** 필터는 걸린 조건 수, 결과 인물은 사람 수 */
  count: number
  onClick: () => void
  /** 패널을 접은 직후 접기 버튼에 있던 포커스를 이어받음 */
  autoFocus?: boolean
  /** 여닫는 패널 id */
  controls: string
}

/** Figma Open Filter (88:636) · 오른쪽 패널 접힘 (483:6993) — 패널을 접으면 그래프 오른쪽 위에 남는 버튼 */
export default function PanelOpenButton({
  icon,
  label,
  count,
  onClick,
  autoFocus = false,
  controls,
}: PanelOpenButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      autoFocus={autoFocus}
      aria-expanded={false}
      aria-controls={controls}
      aria-label={`${label} 열기 · ${count}`}
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-subtle bg-surface pr-2.5 pl-3 shadow-float transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
    >
      <Icon name={icon} className="text-icon-primary" />
      <span className="text-body-medium text-primary">{label}</span>
      <span className="flex size-5 items-center justify-center rounded-full bg-action-primary text-caption-strong text-on-brand">
        {count}
      </span>
    </button>
  )
}
