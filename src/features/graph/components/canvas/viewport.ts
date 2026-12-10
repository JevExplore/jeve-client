import type { Core } from 'cytoscape'

/** 그래프를 맞출 때 패널 가장자리에서 비울 자리 (머리 · 입력창 · 확대 버튼) */
export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
  /** 위 여백 중 열 이름(줄 배치의 '도메인' 같은 작은 글자)이 들어가도 되는 자리 px — 노드 기준으로 위아래 틈을 맞추게 */
  topRoom?: number
}

/** 카드 글자(13px)가 화면에서 10px 이상으로 읽히는 확대 비율 — 고른 노드와 이웃을 맞출 때 이보다 작게 줄이지 않음 */
export const READABLE_ZOOM = 0.75
/** 손으로 줄일 수 있는 기본 한계. 전체 맞춤이 이보다 작아야 하면 그 배율까지 한계를 내림 (graph-controller fit) */
export const OVERVIEW_ZOOM = 0.2
/** 노드가 적어도 이보다 크게 키우지 않음 */
const MAX_FIT_ZOOM = 1.1

interface FitOptions {
  insets: Insets
  /** 다 안 들어올 때 꼭 보이게 할 노드 (고른 노드 · 질의 답 · 결과 인물) */
  focusIds: string[]
  /** true면 전체가 아니라 focusIds를 가운데 두고 맞춤 (고른 노드와 이웃) */
  centerOnFocus?: boolean
  /** 고른 노드 — 고른 노드와 이웃이 다 안 들어오면 이 노드를 가운데 둠 (가장자리에 걸려 가려지지 않게) */
  anchorId?: string | null
  /** 열 배치의 열 이름 자리 (그래프 위쪽) */
  headSpace: number
}

/**
 * 전체(centerOnFocus면 고른 노드와 이웃)가 비운 자리 안 가운데에 들어오게 맞추되, 1.1배보다 커지지 않게.
 * 고른 노드를 맞출 때는 카드가 읽히는 크기(0.75배)까지만 줄이고, 전체를 맞출 때는 하한 없이 전부 들어오게 줄임.
 * 다 안 들어오면 카드 크기는 그대로 두고, 보고 있던 노드가 잘리지 않게 최소한만 옮김 (나머지는 끌어서 봄)
 */
export function fittedViewport(
  cy: Core,
  { insets, focusIds, centerOnFocus = false, anchorId = null, headSpace }: FitOptions,
) {
  const { top, right, bottom, left } = insets
  const focus = cy.collection()
  for (const id of focusIds) focus.merge(cy.getElementById(id))
  const box = (centerOnFocus && focus.nonempty() ? focus : cy.nodes()).boundingBox()
  // 패널이 낮아 머리 · 입력창 여백 합이 캔버스를 넘어도 0 이하가 되지 않게 (60rem 미만은 높이 400px 고정)
  const width = Math.max(cy.width() - left - right, cy.width() * 0.25, 1)
  const height = Math.max(cy.height() - top - bottom, cy.height() * 0.25, 1)
  const boxW = Math.max(box.w, 1)
  const boxH = Math.max(box.h, 1)
  // 열 이름 자리(headSpace)는 위 여백의 topRoom 안에 들어가면 따로 비우지 않음 (노드 위아래 틈이 같아 보이게)
  const room = Math.max(0, insets.topRoom ?? 0)
  const nodesOnly = height / boxH
  const fitHeightZoom =
    headSpace * nodesOnly <= room ? nodesOnly : (height + room) / (boxH + headSpace)
  const fitZoom = Math.min(width / boxW, fitHeightZoom, MAX_FIT_ZOOM)
  // 전체 맞춤은 하한 없이 계산한 배율 그대로 — 큰 그래프도 전부 들어오게.
  // 고른 노드를 맞출 때는 읽히는 크기(0.75)를 지키되, 묶음 펼침처럼 이웃이 10개 넘게 많으면 0.48까지 낮춰 한눈에 들어오게 함
  const minFocusZoom = focus.length > 10 ? 0.48 : READABLE_ZOOM
  const zoom = centerOnFocus ? Math.max(minFocusZoom, fitZoom) : fitZoom
  const pan = {
    x: left + width / 2 - (box.x1 + boxW / 2) * zoom,
    // 노드를 가운데 두고, 열 이름이 머리 쪽 허용 자리(top - room)를 넘으면 그만큼만 내림
    y: top + height / 2 - (box.y1 + boxH / 2) * zoom,
  }
  const headTop = (box.y1 - headSpace) * zoom + pan.y
  if (headTop < top - room) pan.y += top - room - headTop

  const anchor = anchorId ? cy.getElementById(anchorId) : cy.collection()
  if (centerOnFocus && anchor.nonempty()) {
    const { x, y } = anchor.position()
    if (boxW * zoom > width) pan.x = left + width / 2 - x * zoom
    // 열 이름은 위 여백 topRoom까지 들어가도 되니 그만큼 넘칠 때만 고른 노드를 가운데로
    if (boxH * zoom > height || (boxH + headSpace) * zoom > height + room) {
      pan.y = top + height / 2 - y * zoom
    }
    return { zoom, pan }
  }

  if (focus.nonempty()) {
    const f = focus.boundingBox()
    const x1 = f.x1 * zoom + pan.x
    const x2 = f.x2 * zoom + pan.x
    const y1 = f.y1 * zoom + pan.y
    const y2 = f.y2 * zoom + pan.y
    if (x1 < left) pan.x += left - x1
    else if (x2 > left + width) pan.x -= x2 - (left + width)
    if (y1 < top) pan.y += top - y1
    else if (y2 > top + height) pan.y -= y2 - (top + height)
  }
  return { zoom, pan }
}
