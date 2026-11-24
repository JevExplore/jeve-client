import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { cn } from '@/common/utils/cn'

interface DashboardCardProps {
  title?: string
  /** 제목 옆 회색 설명 (예: 같은 표기로 묶인 18건) */
  description?: string
  /** 제목 오른쪽 끝 "… →" 링크 */
  link?: { label: string; to: string }
  /** 제목 오른쪽 끝 컨트롤 (링크 대신) */
  action?: ReactNode
  className?: string
  children: ReactNode
}

/** 관리자 홈 카드 틀 — 흰 배경 · 옅은 테두리 · 제목 줄 */
export default function DashboardCard({
  title,
  description,
  link,
  action,
  className,
  children,
}: DashboardCardProps) {
  return (
    <section
      className={cn(
        'flex min-w-0 flex-col rounded-lg border border-subtle bg-surface px-6 py-5',
        className,
      )}
    >
      {title && (
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="truncate text-title-panel text-primary">{title}</h2>
            {description && (
              <span className="shrink-0 text-small-medium text-placeholder">{description}</span>
            )}
          </div>
          {link && (
            <Link
              to={link.to}
              className="shrink-0 rounded-xs text-body-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-focus"
            >
              {link.label} →
            </Link>
          )}
          {action}
        </header>
      )}
      {children}
    </section>
  )
}
