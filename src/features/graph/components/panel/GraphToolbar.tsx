import type { GraphLayout } from '@/common/stores/layout-store'
import { Segmented } from '@/common/components'
import { cn } from '@/common/utils/cn'

import { LAYOUT_OPTIONS } from '../../constants'

interface GraphToolbarProps {
  mode: GraphLayout
  onModeChange: (mode: GraphLayout) => void
  /** 마지막 동작 (화면 읽기 도구에 알림) */
  status: string
  /** 후속 질문 결과가 0건일 때 상태 문구를 화면에도 보여줌 (질의 결과 패널이 없어서 모두 흐려지기만 하면 이유를 모름) */
  showStatus?: boolean
  className?: string
}

/** 그래프 왼쪽 아래 — 배치 방식 (자유 · 열). 처음으로는 입력창 오른쪽 (GraphResetButton) */
export default function GraphToolbar({
  mode,
  onModeChange,
  status,
  showStatus = false,
  className,
}: GraphToolbarProps) {
  return (
    <div className={cn('relative flex items-center gap-2', className)}>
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
      {/* 0건이면 화면에도 짧게. 질문을 넣은 긴 문장은 위 status로 화면 읽기 도구에만 (긴 질문이면 그래프를 크게 가려서).
          도구 모음 위에 띄움 — 옆에 두면 넓은 화면에서 같은 높이의 후속 질문 입력창 뒤에 가려짐 */}
      {showStatus && (
        <p
          aria-hidden
          className="pointer-events-none absolute bottom-full left-0 mb-2 w-max rounded-lg bg-surface px-3 py-1.5 text-small text-secondary shadow-float"
        >
          후속 질문에 맞는 사람이 없어요
        </p>
      )}
    </div>
  )
}
