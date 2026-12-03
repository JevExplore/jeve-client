import type { ButtonHTMLAttributes, Ref } from 'react'

import Icon from '@/common/components/Icon/Icon'
import { cn } from '@/common/utils/cn'

interface DropdownButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  ref?: Ref<HTMLButtonElement>
  label: string
  /** 있으면 Count 형태 (조건에 맞는 개수를 빨간 숫자로), 없으면 펼침 화살표. null이면 Count 형태인데 개수를 아직 모름 (글자만) */
  count?: number | null
}

/** Figma Dropdown Button (267:88) — 표 위 필터 버튼 */
export default function DropdownButton({
  label,
  count,
  type = 'button',
  className,
  ...props
}: DropdownButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 overflow-hidden rounded-control border border-default bg-surface py-1.75 pr-2 pl-3 transition-colors hover:border-strong hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        className,
      )}
      {...props}
    >
      <span className="max-w-35 truncate text-body-medium text-primary">{label}</span>
      {count === undefined ? (
        <Icon name="chevron-down" size={16} className="text-icon-default" />
      ) : (
        count !== null && <span className="text-body-strong text-brand">{count}</span>
      )}
    </button>
  )
}
