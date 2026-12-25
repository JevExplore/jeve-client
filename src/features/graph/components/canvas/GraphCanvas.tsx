import type { FlatGraphLayout } from '@/common/stores/layout-store'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import type { CanvasEdge, CanvasNode } from '../../utils/looks'
import AnchoredTooltip, { AnchoredActions } from './AnchoredTooltip'
import { GraphController, type ColumnHead, type Insets } from './graph-controller'
import NodeCard from './cards/NodeCard'
import type { NodeActionHandlers } from './NodeActions'
import ZoomControls from './ZoomControls'

/**
 * 활성 카드 — 흐리지 않은 카드 전부 (고르거나 올리면 그 노드와 이웃, 질의 중이면 맞은 것, 아무것도 없으면 전부)
 * 흐린 카드만 선 캔버스 밑. 고르거나 올려도 활성 카드는 위층에 그대로 있어 다시 그려지지 않음
 */
const isActive = (node: CanvasNode) => node.look !== 'dim'

interface GraphCanvasProps {
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  mode: FlatGraphLayout
  /** 화면을 맞출 때 꼭 보이게 할 노드 */
  focusIds: string[]
  /** 고른 노드 — 펼친 이웃을 이 둘레에 놓고 화면을 focusIds 가운데로 맞춤 */
  anchorId: string | null
  /** 말풍선을 띄울 노드 (그래프나 아래 카드에 마우스를 올린 사람) */
  hoveredId: string | null
  /** 말풍선을 붙일 카드 (목록에서 묶인 사람에 올리면 그 묶음 카드). 없으면 hoveredId */
  tooltipAnchorId?: string | null
  onHover: (id: string) => void
  onUnhover: (id: string) => void
  onNodeTap: (id: string, shift: boolean) => void
  onBackgroundTap: () => void
  insets: Insets
  /** 바뀌면 (질의할 때마다) 화면을 다시 맞춤 */
  fitKey: number
  /** 바뀌면 (정렬 버튼) 처음부터 다시 배치 */
  tidyKey: number
  /** 바뀌면 ('처음으로' 버튼) 처음 배치 자리로 되돌림 */
  resetKey?: number
  /** 카드를 끌어 옮겼는지 바뀜 ('처음으로' 버튼을 켜는 조건) */
  onNodesMovedChange?: (moved: boolean) => void
  /** 말풍선 내용 (없으면 띄우지 않음) */
  renderTooltip: (id: string) => ReactNode
  /** 고른 노드 아래 중앙에 붙일 버튼 (없으면 안 띄움) */
  nodeActions?: NodeActionHandlers | null
  /** 화면 읽기 도구용 그래프 요약 */
  'aria-label': string
}

/**
 * 관계 그래프 — Cytoscape 위에 카드를 겹친 탐색 화면 (graph-lab "Cytoscape + 카드")
 * 노드를 누르면 이웃이 펼쳐지고, 끌어서 옮기거나 휠로 확대할 수 있음
 * 키보드로는 아래 인물 카드 · 필터로 같은 결과를 다룸
 */
export default function GraphCanvas({
  nodes,
  edges,
  mode,
  focusIds,
  anchorId,
  hoveredId,
  tooltipAnchorId,
  onHover,
  onUnhover,
  onNodeTap,
  onBackgroundTap,
  insets,
  fitKey,
  tidyKey,
  resetKey = 0,
  onNodesMovedChange,
  renderTooltip,
  nodeActions = null,
  'aria-label': ariaLabel,
}: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const activeViewportRef = useRef<HTMLDivElement>(null)
  const baseEdgesRef = useRef<HTMLCanvasElement>(null)
  const [controller, setController] = useState<GraphController | null>(null)
  const [columns, setColumns] = useState<ColumnHead[]>([])
  const [zoomPercent, setZoomPercent] = useState(100)

  // 확대 · 축소 버튼 사이 배율 (%) — 정수가 바뀔 때만 다시 그림
  useEffect(() => {
    if (!controller) return
    // 첫 화면도 맞춤(fit)이 배율을 바꾸면서 zoom 이벤트로 들어옴
    return controller.onZoom((zoom) => setZoomPercent(Math.round(zoom * 100)))
  }, [controller])

  // 한 번만 만듦 (그리기 전에 만들어야 첫 화면부터 카드 자리가 맞음)
  useLayoutEffect(() => {
    const container = containerRef.current
    const viewport = viewportRef.current
    const activeViewport = activeViewportRef.current
    const baseEdges = baseEdgesRef.current
    if (!container || !viewport || !activeViewport || !baseEdges) return
    const instance = new GraphController(container, [viewport, activeViewport], baseEdges)
    setController(instance)
    return () => instance.destroy()
  }, [])

  // 최신 콜백 · 맞춤 조건을 넘겨 둠
  useLayoutEffect(() => {
    controller?.configure({
      handlers: {
        onHover,
        onUnhover,
        onNodeTap,
        onBackgroundTap,
        onColumns: setColumns,
        onMovedChange: onNodesMovedChange,
      },
      insets,
      focusIds,
      anchorId,
    })
  }, [
    controller,
    onHover,
    onUnhover,
    onNodeTap,
    onBackgroundTap,
    onNodesMovedChange,
    insets,
    focusIds,
    anchorId,
  ])

  // 비울 자리가 바뀌면(좁은 화면에서 도구 모음이 위로 쌓임 등) 다시 맞춤. 사용자가 옮긴 뒤면 그대로 둠
  // 아래 여백만 봄 (좁은 화면에서 도구 모음이 위로 쌓이면 바뀜)
  const bottomInset = insets.bottom
  useEffect(() => {
    controller?.resize()
  }, [controller, bottomInset])

  // 노드 · 선이 바뀌면 맞추고 (늘거나 줄면 다시 배치) — 카드를 그린 직후, 화면에 보이기 전에
  // 마우스를 올린 노드(tooltipAnchorId)나 고른 노드가 있으면 강조 상태 (useGraphExplorer의 highlight.focus와 같음)
  const hasFocus = (tooltipAnchorId ?? anchorId) != null
  useLayoutEffect(() => {
    controller?.sync(nodes, edges, mode, hasFocus)
  }, [controller, nodes, edges, mode, hasFocus])

  // 질의하면 답이 보이게 다시 맞춤 (답에 새 노드가 있어 배치 중이면 배치가 끝날 때 한 번만 맞춤)
  useLayoutEffect(() => {
    if (fitKey > 0) controller?.requestFit()
  }, [controller, fitKey])

  // 정렬 버튼 — 지금 보이는 노드를 처음부터 다시 배치
  useLayoutEffect(() => {
    if (tidyKey > 0) controller?.tidy()
  }, [controller, tidyKey])

  // '처음으로' — 노드를 처음 그래프로 되돌린 sync 뒤에 처음 배치 자리로 (위 sync보다 뒤에 둬야 함)
  // resetKey는 보기 방식을 바꿔도 0으로 안 돌아가서, 새로 열린 캔버스는 열 때 값은 건너뛰고 실제로 늘어날 때만
  // (안 그러면 2.5D에서 '처음으로' 뒤 2D로 바꾸자마자 첫 배치 전에 맞춤이 돎 — LayeredGraphCanvas와 같은 가드)
  const appliedResetKeyRef = useRef(resetKey)
  useLayoutEffect(() => {
    if (!controller || appliedResetKeyRef.current === resetKey) return
    appliedResetKeyRef.current = resetKey
    controller.goHome()
  }, [controller, resetKey])

  // 패널 크기가 바뀌면 (필터 · 사이드바 열고 닫기) 다시 맞춤
  useEffect(() => {
    const container = containerRef.current
    if (!controller || !container) return
    const observer = new ResizeObserver(() => controller.resize())
    observer.observe(container)
    return () => observer.disconnect()
  }, [controller])

  const tooltip = hoveredId ? renderTooltip(hoveredId) : null
  const anchorNodeId = tooltipAnchorId ?? hoveredId
  const cardOf = (node: CanvasNode) => (
    <NodeCard key={node.id} node={node} hovered={node.id === anchorNodeId} />
  )

  // 겹침 순서 — 활성 카드 > 활성 선(Cytoscape) > 흐린 · 보통 카드 > 흐린 · 보통 선(밑 캔버스)
  // 활성은 고르거나 올린 노드와 이어진 것 · 질의에 맞은 것, 그 선은 빨간 선 · 경로 선
  // select-none: 끌어서 옮길 때 카드 글자가 잡히지 않게 · isolate: 밑 층(-z)이 패널 바탕 밑으로는 안 가게
  return (
    <div className="absolute inset-0 isolate select-none">
      <canvas
        ref={baseEdgesRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-20 size-full"
      />

      {/* Cytoscape가 컨테이너를 position: relative로 바꾸므로 크기는 부모를 꽉 채워서 정함 */}
      <div ref={containerRef} role="img" aria-label={ariaLabel} className="size-full" />

      {/* 카드 층 — 누르기 · 끌기는 아래 Cytoscape가 받도록 통과시킴. 흐린 · 보통 카드는 선 캔버스 밑 */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div ref={viewportRef} className="absolute top-0 left-0 origin-top-left">
          {columns.map((column) => (
            <span
              key={column.label}
              style={{ transform: `translate(${column.x}px, ${column.y}px)` }}
              className="absolute top-0 left-0 text-small-strong whitespace-nowrap text-placeholder"
            >
              {column.label}
            </span>
          ))}
          {nodes.filter((node) => !isActive(node)).map(cardOf)}
        </div>
      </div>

      {/* 활성 카드는 선 캔버스 위 */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div ref={activeViewportRef} className="absolute top-0 left-0 origin-top-left">
          {nodes.filter(isActive).map(cardOf)}
        </div>
      </div>

      {controller && anchorId && nodeActions && (
        <AnchoredActions controller={controller} nodeId={anchorId} {...nodeActions} />
      )}

      {controller && anchorNodeId && tooltip && (
        <AnchoredTooltip controller={controller} nodeId={anchorNodeId}>
          {tooltip}
        </AnchoredTooltip>
      )}

      <ZoomControls
        onFit={() => controller?.fit(true, 'all')}
        zoomPercent={zoomPercent}
        onZoomTo={(level) => controller?.zoomTo(level)}
        className="absolute right-6 bottom-5"
      />
    </div>
  )
}
