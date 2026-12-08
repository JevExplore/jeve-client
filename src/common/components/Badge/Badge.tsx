import type { ReactNode } from 'react'

import { cn } from '@/common/utils/cn'

export type BadgeTone = 'neutral' | 'success' | 'info' | 'warning' | 'danger' | 'outline'

interface BadgeProps {
  tone?: BadgeTone
  children: ReactNode
  className?: string
}

const TONE_CLASS: Record<BadgeTone, string> = {
  neutral: 'bg-status-neutral text-status-neutral',
  success: 'bg-status-success text-status-success',
  info: 'bg-status-info text-status-info',
  warning: 'bg-status-warning text-status-warning',
  danger: 'border border-error bg-surface text-status-danger',
  outline: 'border border-default bg-surface text-secondary',
}

/** Figma Badge (266:53) — 상태 · 유형 · 태그 칩. 글자는 160px 넘으면 … 처리 */
export default function Badge({ tone = 'neutral', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full shrink-0 items-center rounded-sm px-1.75 py-0.5',
        TONE_CLASS[tone],
        className,
      )}
    >
      <span className="max-w-40 truncate text-badge">{children}</span>
    </span>
  )
}
