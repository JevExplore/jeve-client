import type { ReactNode } from 'react'

import { cn } from '@/common/utils/cn'

interface KbdProps {
  /** 누를 키 한 글자 */
  children: ReactNode
  title?: string
  className?: string
}

/** 단축키 표시 — 20px 상자. 그림일 뿐이라 화면 읽기 도구에는 aria-keyshortcuts나 안내 문구로 따로 알림 */
export default function Kbd({ children, title, className }: KbdProps) {
  return (
    <kbd
      aria-hidden
      title={title}
      className={cn(
        'flex size-5 shrink-0 items-center justify-center rounded-xs border border-subtle bg-surface font-sans text-caption text-placeholder',
        className,
      )}
    >
      {children}
    </kbd>
  )
}
