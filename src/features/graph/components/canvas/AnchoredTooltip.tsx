import { useSyncExternalStore, type ReactNode } from 'react'

import type { GraphController } from './graph-controller'
import NodeActions, { type NodeActionHandlers } from './NodeActions'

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

/** 고른 노드 바로 아래 중앙에 붙어 다니는 버튼 (상세보기 · 접기) (호버로 카드가 가로로 넓어져도 겹치지 않음) */
export function AnchoredActions({
  controller,
  nodeId,
  ...actions
}: NodeActionHandlers & {
  controller: GraphController
  nodeId: string
}) {
  useSyncExternalStore(controller.subscribe, controller.getVersion)
  const anchor = controller.anchorOf(nodeId)
  if (!anchor) return null
  return (
    <NodeActions
      {...actions}
      style={{ left: anchor.x, top: anchor.bottom + 8 }}
      className="absolute z-10 -translate-x-1/2"
    />
  )
}
