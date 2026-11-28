import type { GraphLayout } from '@/common/stores/layout-store'
import { Segmented } from '@/common/components'
import { cn } from '@/common/utils/cn'

import { LAYOUT_OPTIONS } from '../../constants'

interface GraphToolbarProps {
  mode: GraphLayout
  onModeChange: (mode: GraphLayout) => void
  /** 마지막 동작 (화면 읽기 도구에 알림) */
  status: string
  className?: string
}

/** 그래프 왼쪽 아래 — 배치 방식 (자유 · 열). 처음으로는 입력창 오른쪽 (GraphResetButton) */
export default function GraphToolbar({ mode, onModeChange, status, className }: GraphToolbarProps) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Segmented
        size="small"
        aria-label="그래프 배치"
        options={LAYOUT_OPTIONS}
        value={mode}
        onChange={onModeChange}
        className="w-30 shadow-float"
      />
      <p role="status" className="sr-only">
        {status}
      </p>
    </div>
  )
}
