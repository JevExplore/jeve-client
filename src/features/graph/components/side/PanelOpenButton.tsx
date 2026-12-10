import { Icon, type IconName } from '@/common/components'
import { cn } from '@/common/utils/cn'

interface PanelOpenButtonProps {
  icon: IconName
  /** 필터 · 결과 인물 */
  label: string
  /** 결과 인물 수 (필터는 숫자 없이) */
  count?: number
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
      aria-label={count === undefined ? `${label} 열기` : `${label} 열기 · ${count}`}
      className={cn(
        'flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-subtle bg-surface pl-3 shadow-float transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus',
        // 숫자 배지가 없으면 글자 뒤 여백을 앞과 같게
        count === undefined ? 'pr-3.5' : 'pr-2.5',
      )}
    >
      <Icon name={icon} className="text-icon-primary" />
      <span className="text-body-medium text-primary">{label}</span>
      {count !== undefined && (
        <span className="flex size-5 items-center justify-center rounded-full bg-action-primary text-caption-strong text-on-brand">
          {count}
        </span>
      )}
    </button>
  )
}
