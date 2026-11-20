import type { InputHTMLAttributes, ReactNode } from 'react'

import Icon from '@/common/components/Icon/Icon'
import { cn } from '@/common/utils/cn'

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  children?: ReactNode
}

/** Figma Checkbox (39:90) — 20px 상자 + Body/Large 라벨 */
export default function Checkbox({ children, className, ...inputProps }: CheckboxProps) {
  return (
    <label className={cn('group inline-flex cursor-pointer items-center gap-2', className)}>
      <input type="checkbox" className="peer sr-only" {...inputProps} />
      <span
        aria-hidden
        className="flex size-5 shrink-0 items-center justify-center rounded-xs border-thick border-default bg-surface text-transparent transition-colors group-hover:border-strong peer-checked:border-0 peer-checked:bg-selected peer-checked:text-icon-on-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus"
      >
        <Icon name="check" size={16} />
      </span>
      {children && <span className="text-body-large text-secondary">{children}</span>}
    </label>
  )
}
