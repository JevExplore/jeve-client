import type { ReactNode } from 'react'

import { cn } from '@/common/utils/cn'

interface LegendItemProps {
  /** 점 색 클래스 (예: bg-data-positive) */
  dotClassName: string
  children: ReactNode
  className?: string
}

/** Figma Legend Item (266:83) — 7px 점 + Small 글자 */
export default function LegendItem({ dotClassName, children, className }: LegendItemProps) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-small text-secondary', className)}>
      <span aria-hidden className={cn('size-1.75 shrink-0 rounded-full', dotClassName)} />
      {children}
    </span>
  )
}
