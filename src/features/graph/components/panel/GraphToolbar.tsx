import type { GraphLayout } from '@/common/stores/layout-store'
import { Icon, Segmented } from '@/common/components'
import { cn } from '@/common/utils/cn'

import { LAYOUT_OPTIONS } from '../../constants'

interface GraphToolbarProps {
  mode: GraphLayout
  onModeChange: (mode: GraphLayout) => void
  /** 펼치거나 고른 게 있을 때만 켬 */
  canReset: boolean
  onReset: () => void
  /** 마지막 동작 (화면 읽기 도구에 알림) */
  status: string
  className?: string
}

/** 그래프 왼쪽 아래 — 배치 방식 (자유 · 열) 과 처음으로 */
export default function GraphToolbar({
  mode,
  onModeChange,
  canReset,
  onReset,
  status,
  className,
}: GraphToolbarProps) {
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
      <button
        type="button"
        onClick={onReset}
        disabled={!canReset}
        className="flex h-9 items-center gap-1.5 rounded-full border border-subtle bg-surface pr-3.5 pl-3 text-body-medium text-primary shadow-float transition-colors focus-visible:outline-2 focus-visible:outline-focus enabled:hover:bg-surface-hover disabled:text-disabled"
      >
        <Icon name="history" size={18} />
        처음으로
      </button>
      <p role="status" className="sr-only">
        {status}
      </p>
    </div>
  )
}
