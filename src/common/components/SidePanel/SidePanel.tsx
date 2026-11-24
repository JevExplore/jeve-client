import type { ReactNode } from 'react'

import { cn } from '@/common/utils/cn'

interface SidePanelProps {
  open: boolean
  children: ReactNode
  'aria-label'?: string
}

/**
 * 화면 오른쪽 360px 패널 (검토 대기 · 별칭 사전의 상세 · 편집).
 * 열 때 밀려 들어오고 닫을 때 밀려 나감. 닫혀 있으면 키보드 · 스크린 리더에서 빠짐
 */
export default function SidePanel({ open, children, ...rest }: SidePanelProps) {
  return (
    <div
      role="complementary"
      aria-label={rest['aria-label']}
      inert={!open}
      className={cn(
        'fixed inset-y-0 right-0 z-20 w-90 border-l border-subtle bg-surface transition-transform duration-300 ease-out motion-reduce:transition-none',
        open ? 'translate-x-0' : 'translate-x-full',
      )}
    >
      {children}
    </div>
  )
}
