import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'

import { cn } from '@/common/utils/cn'

import type { CardKind } from '../../../constants'
import type { CanvasEdge, CanvasNode } from '../../../utils/looks'
import KindMark from '../../shared/KindMark'
import CollapseChip from '../CollapseChip'
import type { Insets } from '../viewport'
import ZoomControls from '../ZoomControls'
import { LAYERS, layerOf, type LayerId } from './layered-layout'
import { DENSE_LAYER_THRESHOLD, LAYER_LABEL_ATTR, LayeredScene } from './layered-scene'
import LayerNodeChip from './LayerNodeChip'

interface LayeredGraphCanvasProps {
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  /** 화면을 맞출 때 꼭 보이게 할 노드 */
  focusIds: string[]
  /** 고른 노드 */
  anchorId: string | null
  /** 말풍선을 띄울 노드 */
  hoveredId: string | null
  /** 말풍선을 붙일 카드 (목록에서 묶인 사람에 올리면 그 묶음 카드). 없으면 hoveredId */
  tooltipAnchorId?: string | null
  onHover: (id: string) => void
  onUnhover: (id: string) => void
  onNodeTap: (id: string) => void
  onBackgroundTap: () => void
  insets: Insets
  /** 바뀌면 (질의 · 노드 누르기) 고른 노드와 이웃이 보이게 맞춤 */
  fitKey: number
  /** 바뀌면 (정렬 버튼) 처음 각도로 돌려 전체를 맞춤 */
  tidyKey: number
  /** 바뀌면 ('처음으로' 버튼) 층 집중 보기를 해제 */
  resetKey?: number
  /** 층 집중 보기 켜짐 · 꺼짐 알림 */
  onLayerFocusChange?: (focused: boolean) => void
  /** 카드를 끌어 옮겼는지 바뀜 ('처음으로' 버튼을 켜는 조건) */
  onNodesMovedChange?: (moved: boolean) => void
  /** 입장 애니메이션을 재생해도 되는지 (같은 결과에서 한 번만) — 없으면 장면을 열 때마다 */
  claimIntro?: () => boolean
  renderTooltip: (id: string) => ReactNode
  /** 아래 중앙에 접기 버튼을 붙일 노드 (펼쳐 둔 것이 화면에 있을 때만) */
  collapseNodeId?: string | null
  onCollapse?: () => void
  'aria-label': string
}

/** 층 이름표 표시 — 인재 층 카드는 결과 인물 모양(노란 바탕 · 빨간 테두리)이라 그 표시로 */
const markKind = (kind: CardKind): CardKind => (kind === 'person' ? 'result' : kind)

/**
 * 관계 그래프 2.5D 보기 — 위에서부터 도메인 · 고객사 / 사업 · 프로젝트 / 인재 / 기술 층에 나눠 놓음
 * 2D(GraphCanvas)와 같은 노드 · 선 · 강조를 받아서 그리기만 다름 (펼치기 · 필터 · 묶기는 useGraphExplorer 그대로)
 */
export default function LayeredGraphCanvas({
  nodes,
  edges,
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
  onLayerFocusChange,
  onNodesMovedChange,
  claimIntro,
  renderTooltip,
  collapseNodeId = null,
  onCollapse,
  'aria-label': ariaLabel,
}: LayeredGraphCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const tooltipRef = useRef<HTMLDivElement>(null)
  const collapseRef = useRef<HTMLButtonElement>(null)
  // 최신 콜백을 ref로 감싸 LayerNodeChip memo가 호버 · 선택마다 깨지지 않게 유지
  const callbacksRef = useRef({ onNodeTap, onHover, onUnhover })
  useLayoutEffect(() => {
    callbacksRef.current = { onNodeTap, onHover, onUnhover }
  }, [onNodeTap, onHover, onUnhover])
  const handleNodeTap = useCallback((id: string) => callbacksRef.current.onNodeTap(id), [])
  const handleHover = useCallback((id: string) => callbacksRef.current.onHover(id), [])
  const handleUnhover = useCallback((id: string) => callbacksRef.current.onUnhover(id), [])
  const [scene, setScene] = useState<LayeredScene | null>(null)
  // WebGL 렌더러 초기화가 실패하면 화면을 깨뜨리지 않고 안내만 띄움 (2D로 바꾸면 그대로 볼 수 있음)
  const [initFailed, setInitFailed] = useState(false)
  // 확대 · 축소 버튼 사이 배율 (%) — 장면이 그릴 때 정수가 바뀌면 알려 줌
  const [zoomPercent, setZoomPercent] = useState<number>()
  // 층 이름표를 누르면 그 층만 위에서 내려다보는 각도로 집중 보기 (다시 누르거나 정렬 · 처음으로 시 해제)
  const [activeLayer, setActiveLayer] = useState<LayerId | null>(null)
  const [prevTidyKey, setPrevTidyKey] = useState(tidyKey)
  if (prevTidyKey !== tidyKey) {
    setPrevTidyKey(tidyKey)
    if (tidyKey > 0) setActiveLayer(null)
  }
  const [prevResetKey, setPrevResetKey] = useState(resetKey)
  if (prevResetKey !== resetKey) {
    setPrevResetKey(resetKey)
    setActiveLayer(null)
  }

  const counts = new Map(LAYERS.map(({ id }) => [id, 0]))
  for (const node of nodes) {
    const layer = layerOf(node.kind)
    counts.set(layer, (counts.get(layer) ?? 0) + 1)
  }
  const filledLayers = LAYERS.filter(({ id }) => (counts.get(id) ?? 0) > 0)
  const focusedLayer = activeLayer && (counts.get(activeLayer) ?? 0) > 0 ? activeLayer : null
  const focusedLayerLabel = focusedLayer
    ? (LAYERS.find((layer) => layer.id === focusedLayer)?.label ?? null)
    : null

  useLayoutEffect(() => {
    if (!hostRef.current || !overlayRef.current) return
    try {
      const instance = new LayeredScene(hostRef.current, overlayRef.current)
      setScene(instance)
      return () => instance.destroy()
    } catch {
      setInitFailed(true)
    }
  }, [])

  useLayoutEffect(() => {
    scene?.configure({
      handlers: {
        onBackgroundTap: () => {
          if (anchorId !== null) onBackgroundTap()
          else if (activeLayer !== null) setActiveLayer(null)
        },
        onMovedChange: onNodesMovedChange,
      },
      insets,
      claimIntro,
    })
  }, [scene, anchorId, activeLayer, onBackgroundTap, onNodesMovedChange, insets, claimIntro])

  useLayoutEffect(() => {
    scene?.sync(nodes, edges)
  }, [scene, nodes, edges])

  useEffect(() => scene?.onZoom(setZoomPercent), [scene])

  // 층 집중 해제가 fit보다 먼저 반영돼야 '처음으로' 시 전체 각도로 돌아감
  useLayoutEffect(() => {
    scene?.setFocusedLayer(focusedLayer)
  }, [scene, focusedLayer])

  useEffect(() => {
    onLayerFocusChange?.(focusedLayer !== null)
    return () => onLayerFocusChange?.(false)
  }, [focusedLayer, onLayerFocusChange])

  // 질의 · 노드 누르기 — 고른 노드가 있으면 그 노드와 이웃, 없으면 답(focusIds) 쪽으로
  // '처음으로'가 함께 들어온 커밋에서는 결과 인물 기준 fit 대신 전체 맞춤(resetView)을 우선함
  const focusRef = useRef(focusIds)
  const appliedResetKeyRef = useRef(resetKey)
  useLayoutEffect(() => {
    focusRef.current = focusIds
  }, [focusIds])
  useLayoutEffect(() => {
    if (!scene) return
    if (appliedResetKeyRef.current !== resetKey) {
      appliedResetKeyRef.current = resetKey
      // 끌어 옮긴 자리까지 버리고 처음 배치 · 각도로 (배치는 매번 같아서 처음 자리로 돌아옴)
      scene.tidy()
      return
    }
    if (fitKey > 0) scene.fit(focusRef.current)
  }, [scene, fitKey, resetKey])

  useLayoutEffect(() => {
    if (tidyKey > 0) scene?.tidy()
  }, [scene, tidyKey])

  useEffect(() => {
    const host = hostRef.current
    if (!scene || !host) return
    const observer = new ResizeObserver(() => scene.resize())
    observer.observe(host)
    return () => observer.disconnect()
  }, [scene])

  const tooltip = hoveredId ? renderTooltip(hoveredId) : null
  const tooltipAnchor = tooltipAnchorId ?? hoveredId
  useLayoutEffect(() => {
    scene?.attachTooltip(tooltip ? tooltipRef.current : null, tooltip ? tooltipAnchor : null)
  }, [scene, tooltip, tooltipAnchor])

  // 펼친 노드가 집중 보기 밖 층(흐려진 카드)에 있으면 접기 버튼도 숨김 (다른 층 한가운데 떠 있지 않게)
  const collapseNode = collapseNodeId ? nodes.find((node) => node.id === collapseNodeId) : undefined
  const collapseMuted =
    focusedLayer !== null &&
    collapseNode !== undefined &&
    layerOf(collapseNode.kind) !== focusedLayer
  const showCollapse = Boolean(collapseNodeId && onCollapse && !collapseMuted)
  useLayoutEffect(() => {
    scene?.attachCollapse(showCollapse ? collapseRef.current : null, collapseNodeId)
  }, [scene, showCollapse, collapseNodeId])

  // 고르거나 올린 노드가 있으면 그 이웃 사람 이름도 보임 (평소엔 다른 참여자는 점만)
  const focusing = Boolean(anchorId ?? hoveredId)

  // select-none: 끌어서 돌릴 때 카드 · 이름표 글자가 잡히지 않게
  return (
    <div className="absolute inset-0 overflow-hidden select-none">
      <div ref={hostRef} role="img" aria-label={ariaLabel} className="size-full cursor-grab" />

      <div ref={overlayRef} className="pointer-events-none absolute inset-0">
        {/* 전체 2.5D 보기에서는 판 왼쪽 모서리에 층 이름표를 띄움 (한 층 집중 보기에선 왼쪽 고정 메뉴로 전환) */}
        {focusedLayer === null &&
          filledLayers.map(({ id, label, kinds }) => (
            <button
              key={id}
              type="button"
              {...{ [LAYER_LABEL_ATTR]: id }}
              aria-pressed={false}
              style={{ visibility: 'hidden' }}
              onClick={() => setActiveLayer(id)}
              className="pointer-events-auto absolute top-0 left-0 z-[3600] -ml-3 flex cursor-pointer items-center gap-1.5 rounded-full border border-subtle bg-surface/95 py-1 pr-2.5 pl-2 text-caption-strong whitespace-nowrap text-secondary shadow-float transition-colors hover:border-strong hover:text-primary hover:shadow-card"
            >
              {kinds.map((kind) => (
                <KindMark key={kind} kind={markKind(kind)} />
              ))}
              <span>{label}</span>
              <span className="text-placeholder tabular-nums">{counts.get(id)}</span>
            </button>
          ))}

        {nodes.map((node) => {
          const layer = layerOf(node.kind)
          const muted = focusedLayer !== null && layer !== focusedLayer
          const dense = (counts.get(layer) ?? 0) > DENSE_LAYER_THRESHOLD
          return (
            <LayerNodeChip
              key={node.id}
              node={node}
              hovered={!muted && node.id === tooltipAnchor}
              muted={muted}
              dense={dense}
              showName={
                node.card !== 'person' ||
                focusedLayer === 'people' ||
                node.look === 'sel' ||
                node.look === 'hit' ||
                node.look === 'near' ||
                (focusing && node.look === 'normal')
              }
              onTap={handleNodeTap}
              onHover={handleHover}
              onUnhover={handleUnhover}
            />
          )
        })}

        {showCollapse && onCollapse && (
          <CollapseChip
            ref={collapseRef}
            onCollapse={onCollapse}
            style={{ visibility: 'hidden' }}
            className="absolute top-0 left-0 z-[3500]"
          />
        )}

        <div
          ref={tooltipRef}
          style={{ visibility: 'hidden' }}
          className="absolute top-0 left-0 z-[4000]"
        >
          {tooltip}
        </div>
      </div>

      {initFailed && (
        <p className="absolute inset-x-0 top-1/2 text-center text-body text-secondary">
          이 브라우저에서는 2.5D 보기를 그릴 수 없어요. 자유나 줄 배치로 봐 주세요.
        </p>
      )}

      {scene && (
        <>
          {/* 한 층 집중 보기일 때 왼쪽에 층 이동 메뉴를 고정해 다른 층으로 한 번에 전환 */}
          <AnimatePresence>
            {focusedLayer !== null && (
              <motion.nav
                aria-label="층 이동"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                onPointerDown={(event) => event.stopPropagation()}
                className="pointer-events-auto absolute top-1/2 left-6 z-[3600] flex -translate-y-1/2 flex-col items-start gap-2"
              >
                {filledLayers.map(({ id, label, kinds }) => {
                  const isFocused = focusedLayer === id
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={isFocused}
                      onClick={() => setActiveLayer((prev) => (prev === id ? null : id))}
                      className={cn(
                        'flex cursor-pointer items-center gap-1.5 rounded-full border py-1.5 pr-3 pl-2.5 text-caption-strong whitespace-nowrap shadow-float transition-colors',
                        isFocused
                          ? 'border-focus bg-selected text-on-brand shadow-popover'
                          : 'border-subtle bg-surface/95 text-secondary hover:border-strong hover:text-primary hover:shadow-card',
                      )}
                    >
                      {kinds.map((kind) => (
                        <KindMark key={kind} kind={markKind(kind)} />
                      ))}
                      <span>{label}</span>
                      <span
                        className={cn(
                          'tabular-nums',
                          isFocused ? 'text-on-brand/80' : 'text-placeholder',
                        )}
                      >
                        {counts.get(id)}
                      </span>
                      {isFocused && (
                        <span aria-hidden className="ml-0.5 text-on-brand/80">
                          ×
                        </span>
                      )}
                    </button>
                  )
                })}
              </motion.nav>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {focusedLayerLabel && (
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                onClick={() => setActiveLayer(null)}
                className="absolute bottom-22 left-1/2 z-[3700] flex -translate-x-1/2 cursor-pointer items-center gap-2 rounded-full border border-focus bg-selected px-4 py-1.5 text-small-strong whitespace-nowrap text-on-brand shadow-popover transition hover:opacity-95"
              >
                <span>{focusedLayerLabel} 층만 보는 중</span>
                <span aria-hidden className="text-on-brand/40">
                  |
                </span>
                <span className="text-on-brand/90">전체 층 보기 ×</span>
              </motion.button>
            )}
          </AnimatePresence>

          <ZoomControls
            onFit={() => {
              setActiveLayer(null)
              scene.resetView()
            }}
            zoomPercent={zoomPercent}
            onZoomTo={(level) => scene.zoomTo(level)}
            className="absolute right-6 bottom-5"
          />
        </>
      )}
    </div>
  )
}
