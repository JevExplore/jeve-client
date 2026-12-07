import { useSyncExternalStore, type ReactNode } from 'react'

import CollapseChip from './CollapseChip'
import type { GraphController } from './graph-controller'

interface AnchoredTooltipProps {
  controller: GraphController
  nodeId: string
  children: ReactNode
}

/** 말풍선과 카드 사이 */
const GAP = 10

/**
 * 노드 위에 붙어 다니는 말풍선 — 이동 · 확대 · 배치 때 이것만 다시 그림 (카드 전체는 그대로)
 */
export default function AnchoredTooltip({ controller, nodeId, children }: AnchoredTooltipProps) {
  useSyncExternalStore(controller.subscribe, controller.getVersion)
  const anchor = controller.anchorOf(nodeId)
  if (!anchor) return null

  return (
    <div
      style={{ left: anchor.x, top: anchor.top - GAP }}
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full"
    >
      {children}
    </div>
  )
}

/** 고른 노드 오른쪽에 붙어 다니는 접기 버튼 (말풍선처럼 이동 · 확대 때 이것만 다시 그림) */
export function AnchoredCollapse({
  controller,
  nodeId,
  onCollapse,
}: {
  controller: GraphController
  nodeId: string
  onCollapse: () => void
}) {
  useSyncExternalStore(controller.subscribe, controller.getVersion)
  const anchor = controller.anchorOf(nodeId)
  if (!anchor) return null
  return (
    <CollapseChip
      onCollapse={onCollapse}
      style={{ left: anchor.right + 6, top: anchor.middle }}
      className="absolute z-10 -translate-y-1/2"
    />
  )
}
