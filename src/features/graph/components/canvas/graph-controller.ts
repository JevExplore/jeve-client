import type { FlatGraphLayout } from '@/common/stores/layout-store'
import cytoscape, {
  type Core,
  type Layouts,
  type NodeCollection,
  type NodeSingular,
} from 'cytoscape'

import { cardSizeOf, FOCUS_SCALE_MAX } from '../../constants'
import { emphasizedIds, type CanvasEdge, type CanvasNode } from '../../utils/looks'
import type { NodeKind } from '../../types'
import { isPersonClusterId } from '../../utils/collapse-people'
import { labelSizeAt, placeEdgeLabels } from './edge-labels'
import { drawBaseEdges, type BaseEdgeLook } from './base-edges'
import { applyEdgeLooks, buildGraphStyle, readBaseEdgeLook, readLabelFont } from './graph-style'
import {
  COLUMN_HEAD_SPACE,
  columnHeads,
  currentPositions,
  edgeLabelGap,
  elkPositions,
  fcoseLayout,
  packFreeComponents,
  presetLayout,
  separated,
  type ColumnHead,
  type Point,
} from './layouts'
import { fittedViewport, OVERVIEW_ZOOM, READABLE_ZOOM, type Insets } from './viewport'

export type { ColumnHead, Insets }

interface GraphHandlers {
  onHover: (id: string) => void
  /** 그 노드에서 마우스가 나감 — 그 사이 다른 곳(아래 카드)에 올렸으면 지우지 않게 id를 넘김 */
  onUnhover: (id: string) => void
  /** shift: Shift를 누른 채 누름 (비교에 담기) */
  onNodeTap: (id: string, shift: boolean) => void
  onBackgroundTap: () => void
  onColumns: (heads: ColumnHead[]) => void
  /** 카드를 끌어 옮겼는지 바뀜 ('처음으로' 버튼을 켜는 조건) */
  onMovedChange?: (moved: boolean) => void
}

/** 멀리서 볼 때 사람 이름을 키우는 한도 (카드 높이 50px 안에 들게) */
const NAME_SCALE_MAX = 2
/** 이보다 축소되면 강조 카드(고른 · 결과 · 이어진)를 키움 */
const FOCUS_FROM_ZOOM = 0.8
/** 이 줌에서 강조 카드를 키울 배율 — 0.1 단위, 반올림한 뒤에 한도를 걸어야 1.15가 1.2로 올라가지 않음 */
const focusScaleAt = (zoom: number) =>
  Math.min(FOCUS_SCALE_MAX, Math.round(Math.max(1, FOCUS_FROM_ZOOM / zoom) * 10) / 10)
/** 새로 펼친 노드를 이웃 근처에 흩어 놓는 폭 (배치가 이어서 다듬음) */
const SPAWN_SPREAD = 120
/** 고른 노드 둘레에 새 이웃을 놓는 거리 (카드 폭 + 역할 라벨 여유 틈 확보) */
const RING_RADIUS = 310
/** 끄는 카드와 다른 카드 사이에 두는 틈 */
const PUSH_GAP = 14
/** 놓은 뒤 겹친 카드가 비켜나는 시간 */
const SETTLE_MS = 180
/** 카드에 붙여 두는 노드 id — 컨트롤러가 카드를 찾을 때 씀 */
export const CARD_ID_ATTR = 'data-node-id'
/** 축소 화면에서 크게 보이는 카드 표시 (카드 CSS가 위로 올림) */
const ENLARGED_ATTR = 'data-enlarged'

const NOOP_HANDLERS: GraphHandlers = {
  onHover: () => {},
  onUnhover: () => {},
  onNodeTap: () => {},
  onBackgroundTap: () => {},
  onColumns: () => {},
}

/**
 * 관계 그래프 (graph-lab "Cytoscape + 카드")
 * 배치 · 누르기 · 끌기 · 이동 · 확대는 Cytoscape가 하고, 노드 자리에 HTML 카드를 같은 좌표로 겹쳐 그림.
 * React는 카드 내용만 그리고, 카드 위치는 여기서 한 프레임에 한 번씩 직접 맞춤 (React를 다시 그리지 않음)
 */
export class GraphController {
  readonly cy: Core
  private readonly container: HTMLElement
  /** 카드를 담은 층들 (흐린 카드 · 활성 카드) — 이동 · 확대를 그대로 따라감 */
  private readonly viewports: HTMLElement[]
  /** 보통 · 흐린 선을 그리는 카드 층 밑 캔버스 */
  private readonly baseEdges: HTMLCanvasElement
  private readonly baseEdgeLook: BaseEdgeLook

  private handlers = NOOP_HANDLERS
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
  /** 화면을 맞출 때 꼭 보이게 할 노드 (고른 노드와 이웃 · 질의 답 · 결과 인물) */
  private focusIds: string[] = []
  /** 고른 노드 — 새로 펼친 이웃을 이 노드 둘레에 놓고, 화면도 focusIds를 가운데 둠 */
  private anchorId: string | null = null
  private mode: FlatGraphLayout | null = null
  /** 마우스를 올려 둔 노드 */
  private hovered: string | null = null
  /** 사용자가 직접 끌거나 확대했는지 — 그랬으면 패널 크기가 바뀌어도 보던 화면을 그대로 둠 */
  private userMoved = false
  /** 보기 방식(자유 · 줄)마다 처음 자동 배치한 자리 — '처음으로'가 되돌아갈 곳 (자유 배치는 매번 무작위라 다시 배치하면 달라짐) */
  private homeByMode = new Map<FlatGraphLayout, Map<string, Point>>()
  /** 처음 배치 뒤 카드를 끌어 옮겼는지 */
  private moved = false

  private layout: Layouts | null = null
  /** 배치 중이면 시작 시각 (끝나면 layoutstop에서 직접 맞추므로 그 사이 맞춤 요청은 건너뜀). 아니면 0 */
  private layoutStartedAt = 0
  /** 마지막으로 화면을 맞춘 시각 — 같은 렌더에서 sync와 fitKey가 연달아 맞추지 않게 */
  private lastFitAt = 0
  /** 늦게 끝난 옛 배치(ELK 계산)를 버리기 위한 번호 */
  private layoutToken = 0
  /** 지금 움직이는 배치가 카드를 놓을 자리 — 움직이는 도중 돌아온 카드는 이 자리 기준으로 비켜 놓음. 다 놓이면 비움 */
  private layoutTargets: Map<string, Point> | null = null
  private hasColumns = false
  /** 처음 배치는 움직임 없이 바로 놓고, 그 뒤(펼치기 · 배치 바꾸기)부터 움직이며 옮김 */
  private laidOut = false
  /** 빠진 노드의 마지막 자리 (필터를 다시 켜면 그 자리로). 배치 방식이 바뀌면 맞지 않아서 비움 */
  private readonly lastPositions = new Map<string, Point>()
  private placeRaf = 0
  private pushRaf = 0
  /** 놓은 뒤 비켜나는 움직임이 끝나면 도착 자리를 비우는 타이머 */
  private settleTimer = 0
  /** 지금 끌고 있는 노드 — 한 프레임에 한 번 겹치는 카드를 밀어냄 */
  private dragged: NodeSingular | null = null
  private resizeRaf = 0
  /** 선 이름 글꼴 (이름 자리를 잡을 때 글자 폭을 잼) */
  private readonly labelFont: string
  /** 선 이름 자리를 다시 잡아야 하는지 — 화면만 끌면 카드와 이름이 같이 움직여서 그대로 둠 */
  private labelsDirty = true
  /** 카드 DOM 위치(transform)를 다시 써야 하는지 — 화면 이동 · 확대 중에는 viewport만 움직이므로 개별 카드를 안 건드림 */
  private cardsDirty = true
  private cardDomDirty = true
  private cardElCache: { id: string; el: HTMLElement }[] = []
  private lastNameScale = ''
  /** 강조 카드 (고른 · 결과 · 이어진) — 축소됐을 때 이것만 키움 */
  private enlargedIds = new Set<string>()
  private focusScale = 1
  /** 카드 요소의 data-enlarged를 다시 맞춰야 하는지 */
  private enlargedDirty = false
  /** 카드 요소마다 마지막으로 쓴 transform */
  private readonly cardTransforms = new WeakMap<HTMLElement, string>()
  private lastZoomedOut: boolean | null = null
  private lastLabelSizeStep = -1

  /** 이동 · 확대 · 노드 이동을 구독 (말풍선처럼 노드를 따라다니는 것) */
  private readonly listeners = new Set<() => void>()
  /** 바뀔 때마다 늘어나는 번호 (useSyncExternalStore 스냅샷) */
  private version = 0

  constructor(container: HTMLElement, viewports: HTMLElement[], baseEdges: HTMLCanvasElement) {
    this.container = container
    this.viewports = viewports
    this.baseEdges = baseEdges
    this.baseEdgeLook = readBaseEdgeLook(container)
    this.labelFont = readLabelFont(container)
    this.cy = cytoscape({
      container,
      style: buildGraphStyle(container),
      // 전체 맞춤(OVERVIEW_ZOOM)까지는 줄어들게. 그보다 작게는 손으로도 못 줄임
      minZoom: OVERVIEW_ZOOM,
      maxZoom: 1.6,
      boxSelectionEnabled: false,
      autounselectify: true,
    })
    this.bindEvents()
  }

  /** React 쪽 최신 콜백 · 맞춤 조건 */
  configure(options: {
    handlers: GraphHandlers
    insets: Insets
    focusIds: string[]
    anchorId: string | null
  }) {
    this.handlers = options.handlers
    const { insets } = options
    const prev = this.insets
    const insetsChanged =
      insets.top !== prev.top ||
      insets.right !== prev.right ||
      insets.bottom !== prev.bottom ||
      insets.left !== prev.left ||
      insets.topRoom !== prev.topRoom
    this.insets = insets
    this.focusIds = options.focusIds
    this.anchorId = options.anchorId
    // 머리 · 도구 모음 자리를 다시 재서 여백이 바뀌면, 손대지 않은 화면은 새 여백으로 다시 맞춤 (첫 맞춤이 잰 값보다 먼저일 때)
    if (insetsChanged && !this.userMoved && this.cy.nodes().nonempty()) this.resize()
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getVersion = () => this.version

  /** 보이는 노드 · 선을 맞추고, 늘거나 줄었으면 (또는 배치 방식이 바뀌면) 다시 배치 */
  /** hasFocus: 고르거나 마우스를 올린 노드가 있음 (축소 화면에서 키울 카드를 정할 때 씀) */
  sync(nodes: CanvasNode[], edges: CanvasEdge[], mode: FlatGraphLayout, hasFocus = false) {
    const cy = this.cy
    const want = new Set([...nodes.map((n) => n.id), ...edges.map((e) => e.id)])
    const removed = cy.elements().filter((el) => !want.has(el.id()))
    // '+N' 묶음 카드가 빠졌으면 묶음을 펼친 것
    const openedCluster = removed
      .nodes()
      .filter((node) => isPersonClusterId(node.id()))
      .nonempty()
    // 마우스를 올려 둔 노드가 사라지면 말풍선 상태도 정리 (다시 생겼을 때 저절로 뜨지 않게)
    if (this.hovered && !want.has(this.hovered)) this.onLeave()
    // 빠지는 노드 자리를 기억 — 필터를 다시 켜면 그 자리로 돌아옴
    removed.nodes().forEach((node) => {
      this.lastPositions.set(node.id(), { ...node.position() })
      // 움직이는 도중 빠진 카드는 도착 자리도 지움 (다시 들어오면 그 자리로 움직이지 않으니까)
      this.layoutTargets?.delete(node.id())
    })
    removed.remove()

    // 자리를 기억해 둔 노드가 아닌, 처음 들어온 노드
    const fresh: string[] = []
    // 기억해 둔 자리로 돌아온 노드 (그 사이 다른 카드가 그 자리에 왔으면 비켜 놓고, 열 제목을 다시 맞춤)
    const restored: string[] = []
    // 고른 노드에 선만 새로 붙었는지 (이미 있던 카드가 이웃이 됨 — 새 노드가 없어 배치는 안 하지만 화면은 다시 맞춤)
    let anchorGainedEdge = false
    let labeledChanged = false
    let topologyChanged = removed.nonempty()
    cy.batch(() => {
      for (const node of nodes) {
        const existing = cy.getElementById(node.id)
        if (existing.nonempty()) {
          if (existing.data('name') !== node.name) existing.data('name', node.name)
          continue
        }
        topologyChanged = true
        const remembered = this.lastPositions.get(node.id)
        cy.add({
          group: 'nodes',
          data: { id: node.id, kind: node.kind, name: node.name },
          position: remembered ?? this.spawnPoint(node.id, edges),
        })
        if (remembered) restored.push(node.id)
        else fresh.push(node.id)
      }
      for (const edge of edges) {
        const existing = cy.getElementById(edge.id)
        if (existing.nonempty()) {
          // 묶은 선은 id는 그대로인데 이름이 바뀜 (예: 2차를 끄면 '1·2·3차' → '1·3차')
          if (existing.data('label') !== edge.label) {
            existing.data('label', edge.label)
            labeledChanged = true
          }
          continue
        }
        topologyChanged = true
        if (edge.source === this.anchorId || edge.target === this.anchorId) anchorGainedEdge = true
        cy.add({
          group: 'edges',
          data: {
            id: edge.id,
            source: edge.source,
            target: edge.target,
            label: edge.label,
            type: edge.type,
          },
        })
      }
      if (applyEdgeLooks(cy, edges)) labeledChanged = true
    })
    // 강조 카드가 바뀌었거나 새로 들어왔으면 그 카드 크기를 지금 배율로
    this.enlargedIds = emphasizedIds(nodes, hasFocus)
    if (this.applyFocusScale()) {
      labeledChanged = true
      this.enlargedDirty = true
    }
    // React가 방금 그린 카드도 이 자리에서 바로 위치를 잡음 (한 프레임도 (0, 0)에 보이지 않게)
    // 카드 요소 목록은 sync마다 다시 모음 — 노드 구성이 같아도 React가 카드를 새로 그렸을 수 있음
    this.cardDomDirty = true
    if (topologyChanged) {
      this.cardsDirty = true
      this.labelsDirty = true
    } else if (labeledChanged) {
      this.labelsDirty = true
    }
    this.placeCards()

    const modeChanged = this.mode !== mode
    this.mode = mode
    // 빠지기만 했거나 기억해 둔 자리로 돌아온 것뿐이면 (필터 끄고 켜기 · 처음으로) 다시 배치하지 않음 — 보던 그림이 그대로
    if (modeChanged) {
      // 배치 방식이 바뀌면 기억한 자리가 맞지 않음. 같은 방식으로 펼칠 때는 남겨서 필터를 다시 켜면 그 자리로
      this.lastPositions.clear()
      this.setMoved(false)
      this.runLayout(Infinity)
    } else {
      // 돌아온 카드를 먼저 비켜 놓음 — 숨긴 사이 정렬 · 배치로 다른 카드가 그 자리에 왔을 수 있음 (새 카드는 아직 자리가 없어서 빼고)
      if (restored.length > 0) {
        const positions = currentPositions(cy)
        for (const id of fresh) positions.delete(id)
        // 정렬 · 배치로 카드가 아직 움직이는 중이면 지금 좌표가 아니라 도착할 자리 기준으로 (끝난 뒤 겹치지 않게)
        if (fresh.length === 0) {
          for (const [id, target] of this.layoutTargets ?? []) {
            if (positions.has(id) && !restored.includes(id)) positions.set(id, target)
          }
        }
        const settled = separated(cy, positions, new Set(restored), this.hasColumns)
        cy.batch(() => {
          for (const id of restored) {
            const point = settled.get(id)
            if (point) cy.getElementById(id).position(point)
          }
        })
      }
      if (fresh.length > 0) {
        if (mode === 'fcose') {
          const anchor = this.anchorId ? cy.getElementById(this.anchorId) : cy.collection()
          if (anchor.nonempty() && !fresh.includes(anchor.id())) {
            this.ringAround(anchor.position(), fresh)
          }
          // 기존 카드는 그 자리 그대로 두고 새 카드만 놓음 (끌어다 둔 배치를 지킴).
          // 묶음을 펼쳐 한꺼번에 많이 늘 때만 주변 카드도 자리를 양보해 아래로 밀리지 않게 함
          if (openedCluster && fresh.length > 4) {
            this.runLayout(fresh.length, undefined, false, true)
          } else {
            this.runLayout(fresh.length, new Set(fresh))
          }
        } else {
          this.runLayout(fresh.length)
        }
      }
    }
    if (
      !modeChanged &&
      fresh.length === 0 &&
      this.hasColumns &&
      (removed.nodes().nonempty() || restored.length > 0)
    ) {
      // 다시 배치하지 않아도 열 제목은 지금 카드로 (마지막 프로젝트를 끄면 '프로젝트' 제목이 남지 않게)
      // 끌어 놓은 뒤 비켜나는 중인 카드는 도착할 자리로 (멈춘 뒤 제목이 중간 자리에 남지 않게)
      this.setColumns(
        new Map(
          cy
            .nodes()
            .map(
              (node) => [node.id(), this.layoutTargets?.get(node.id()) ?? node.position()] as const,
            ),
        ),
      )
    }
    if (!modeChanged && fresh.length === 0 && anchorGainedEdge) this.requestFit()
  }

  /** 새 노드를 고른 노드 둘레에 바깥쪽 부채꼴(인원이 많으면 2겹)로 놓음 */
  private ringAround(center: Point, ids: string[]) {
    const cy = this.cy
    const rest = cy.nodes().filter((n) => !ids.includes(n.id()))
    const box = rest.boundingBox()
    const outward = Math.atan2(center.y - (box.y1 + box.y2) / 2, center.x - (box.x1 + box.x2) / 2)
    const twoRings = ids.length > 6
    const innerCount = twoRings ? Math.ceil(ids.length * 0.42) : ids.length
    const placeArc = (group: string[], radius: number, maxSpread: number) => {
      const spread = Math.min(maxSpread, Math.max(0.8, group.length * 0.42))
      group.forEach((id, i) => {
        const angle =
          group.length === 1
            ? outward
            : outward - spread / 2 + (spread * i) / Math.max(group.length - 1, 1)
        cy.getElementById(id).position({
          x: center.x + Math.cos(angle) * radius,
          y: center.y + Math.sin(angle) * radius,
        })
      })
    }
    if (twoRings) {
      placeArc(ids.slice(0, innerCount), RING_RADIUS, Math.PI * 1.15)
      placeArc(ids.slice(innerCount), RING_RADIUS + 180, Math.PI * 1.35)
    } else {
      placeArc(ids, RING_RADIUS, Math.PI * 1.5)
    }
  }

  /**
   * 전체가 들어오게 맞추되, 카드가 읽히는 크기보다 작아지거나 1.1배보다 커지지 않게.
   * 다 안 들어오면 카드 크기는 그대로 두고, 보고 있던 노드가 보이게 옮김 (나머지는 끌어서 봄)
   */
  /** @param scope all: 그래프 전체 보기 버튼 — 노드를 골라 둬도 전체를 맞춤 (auto는 고른 노드와 이웃 기준) */
  fit(animate = true, scope: 'auto' | 'all' = 'auto') {
    const cy = this.cy
    if (cy.nodes().empty()) return
    const anchorId = scope === 'all' ? null : this.anchorId
    const fitOptions = {
      insets: this.insets,
      focusIds: scope === 'all' ? [] : this.focusIds,
      centerOnFocus: anchorId !== null,
      anchorId,
      headSpace: this.hasColumns ? COLUMN_HEAD_SPACE : 0,
    }
    // 늘 기본 카드 크기에서 맞추기 시작 — 직전 확대 상태와 상관없이 같은 결과가 나오게
    const previousScale = this.focusScale
    this.setFocusScale(1)
    let viewport = fittedViewport(cy, fitOptions)
    // 패널이 비운 자리보다 작으면(높이 0 등) 맞출 수 없음
    if (!Number.isFinite(viewport.zoom) || viewport.zoom <= 0) {
      this.setFocusScale(previousScale)
      return
    }
    // 맞춘 줌에서 강조 카드가 커질 크기를 반영하고 다시 맞춤 — 첫 클릭부터 커진 카드까지 여백 안에 들어오게
    // (배율이 커지면 줌이 줄기만 해서 두세 번 안에 멈춤)
    for (let i = 0; i < 3; i++) {
      const scale = focusScaleAt(viewport.zoom)
      if (scale === this.focusScale) break
      this.setFocusScale(scale)
      viewport = fittedViewport(cy, fitOptions)
    }
    // 전체 맞춤 배율이 기본 축소 한계보다 작으면 한계를 내려서 cytoscape가 배율을 잘라 내지 않게
    cy.minZoom(Math.min(OVERVIEW_ZOOM, viewport.zoom))
    cy.stop(true)
    this.userMoved = false
    this.lastFitAt = performance.now()
    if (animate) cy.animate(viewport, { duration: 300 })
    else cy.viewport(viewport)
  }

  /**
   * 화면 맞춤 요청 (질의 · 펼치기 · 노드 고르기) — 배치가 진행 중이면 끝날 때 맞추므로 건너뛰고,
   * 방금 sync에서 맞췄으면 다시 맞추지 않음 (배치 도중 한 번, 끝나고 또 한 번 카메라가 튀지 않게)
   */
  requestFit() {
    const now = performance.now()
    // 배치가 끝나지 않고 멈춘 경우(오류 등)에도 맞춤이 영영 막히지 않게 3초가 지나면 그대로 맞춤
    if (this.layoutStartedAt > 0 && now - this.layoutStartedAt < 3000) return
    if (now - this.lastFitAt < 50) return
    this.fit()
  }

  /** 지금 보이는 노드를 처음부터 다시 배치 (끌거나 여러 번 펼쳐서 흐트러졌을 때) */
  tidy() {
    if (this.cy.nodes().nonempty()) this.runLayout(Infinity, undefined, true)
    // 자유 배치 정렬은 매번 무작위라 처음 배치와 다른 자리 — '처음으로'로 돌아갈 수 있게 켜 둠.
    // 줄 배치는 매번 같은 자리라 정렬이 곧 처음 모습이므로 끔
    if (this.mode === 'fcose' && this.homeByMode.has('fcose')) this.setMoved(true)
    else if (this.mode === 'elk') this.setMoved(false)
  }

  /**
   * '처음으로' — 이 보기 방식의 처음 배치 자리로 카드를 되돌리고 전체를 맞춤.
   * React가 노드를 처음 그래프로 되돌린(sync) 뒤에 부름. 처음 자리가 없는 노드는 지금 자리 그대로
   */
  goHome() {
    const cy = this.cy
    this.setMoved(false)
    const home = this.mode ? this.homeByMode.get(this.mode) : undefined
    if (!home || cy.nodes().empty()) {
      this.fit(true, 'all')
      return
    }
    this.layout?.stop()
    cy.stop(true)
    const token = ++this.layoutToken
    const raw = new Map(
      cy.nodes().map((node) => [node.id(), home.get(node.id()) ?? node.position()] as const),
    )
    // 처음 자리가 없는 노드(필터를 넓혀 나중에 보인 것 등)는 지금 자리에 두되, 돌아온 카드와 겹치면 그것만 비켜 놓음
    const extras = new Set(
      cy
        .nodes()
        .filter((node) => !home.has(node.id()))
        .map((node) => node.id()),
    )
    const targets = extras.size > 0 ? separated(cy, raw, extras, this.hasColumns) : raw
    if (this.hasColumns) this.setColumns(targets)
    this.layoutTargets = targets
    this.layoutStartedAt = performance.now()
    const layout = presetLayout(cy, targets, true)
    this.layout = layout
    layout.one('layoutstop', () => {
      if (this.layout !== layout || token !== this.layoutToken || cy.destroyed()) return
      this.layoutStartedAt = 0
      this.layoutTargets = null
      this.fit(true, 'all')
    })
    layout.run()
  }

  private setMoved(moved: boolean) {
    if (this.moved === moved) return
    this.moved = moved
    this.handlers.onMovedChange?.(moved)
  }

  /** 배율을 바꿈 (1 = 카드 원래 크기, 100%) */
  zoomTo(level: number) {
    const cy = this.cy
    const { left, right, top, bottom } = this.insets
    cy.stop(true)
    this.userMoved = true
    cy.animate(
      {
        zoom: {
          level,
          // 머리 · 입력창 · 확대 버튼을 뺀 실제 그래프 자리 가운데를 기준으로
          renderedPosition: {
            x: (cy.width() + left - right) / 2,
            y: (cy.height() + top - bottom) / 2,
          },
        },
      },
      { duration: 150 },
    )
  }

  /** 지금 배율을 바로 한 번, 그 뒤로 바뀔 때마다 부름 — 해제 함수를 돌려줌
   *  (첫 배치를 바로 맞추는 '자유'는 구독 전에 맞춤이 끝나 zoom 이벤트를 놓치므로 지금 값부터 알림) */
  onZoom(listener: (zoom: number) => void) {
    const handler = () => listener(this.cy.zoom())
    this.cy.on('zoom', handler)
    handler()
    return () => {
      if (!this.cy.destroyed()) this.cy.off('zoom', handler)
    }
  }

  /** 노드의 화면 좌표 (가운데 x, 위 top, 아래 bottom) — 말풍선은 위, 펼치기 · 접기 버튼은 아래 중앙 */
  anchorOf(id: string) {
    const node = this.cy.getElementById(id)
    if (node.empty()) return null
    const box = node.renderedBoundingBox()
    return { x: (box.x1 + box.x2) / 2, top: box.y1, bottom: box.y2 }
  }

  /**
   * 패널 크기가 바뀜 (사이드바 · 필터 열고 닫기, 창 크기) — 한 프레임에 한 번, 애니메이션 없이 맞춤
   * 사용자가 직접 끌거나 확대해 둔 뒤라면 캔버스 크기만 다시 재고 보던 화면은 그대로 둠
   */
  resize() {
    if (this.resizeRaf) return
    this.resizeRaf = requestAnimationFrame(() => {
      this.resizeRaf = 0
      if (this.cy.destroyed()) return
      this.cy.resize()
      if (!this.userMoved) this.fit(false)
      // 화면을 옮긴 뒤면 맞춤을 안 해서 viewport 이벤트가 안 옴 — 밑 선 캔버스 크기 · 선을 다시 그리게
      this.schedulePlace()
    })
  }

  destroy() {
    this.layoutToken++
    this.layout?.stop()
    cancelAnimationFrame(this.placeRaf)
    cancelAnimationFrame(this.pushRaf)
    window.clearTimeout(this.settleTimer)
    cancelAnimationFrame(this.resizeRaf)
    this.container.removeEventListener('mouseleave', this.onLeave)
    this.listeners.clear()
    this.cy.destroy()
  }

  /** 노드 위에서 그래프 밖으로 바로 나가면 mouseout이 안 올 때가 있어 직접 닫음 */
  private onLeave = () => {
    this.container.style.cursor = ''
    if (this.hovered) this.handlers.onUnhover(this.hovered)
    this.hovered = null
  }

  private bindEvents() {
    const cy = this.cy
    cy.on('viewport', () => this.schedulePlace())
    cy.on('position', 'node', () => {
      this.cardsDirty = true
      this.labelsDirty = true
      this.schedulePlace()
    })
    // 라벨이 켜진 선이 있을 때만, 0.5px 단위로 크기가 실제로 바뀔 때 선 이름 글자 크기를 다시 계산
    cy.on('zoom', () => {
      // 라벨이 없는 동안의 배율은 기억하지 않음 (나중에 라벨이 생긴 뒤 같은 단계로 돌아와도 다시 계산되게)
      if (cy.edges('.labeled').empty()) {
        this.lastLabelSizeStep = -1
        return
      }
      const step = Math.round(labelSizeAt(cy.zoom()) * 2)
      if (step !== this.lastLabelSizeStep) {
        this.lastLabelSizeStep = step
        this.labelsDirty = true
        cy.style().update()
      }
    })
    // 사용자가 직접 움직인 것 (배경 끌기 · 휠 · 두 손가락 확대 · 노드 끌기)
    cy.on('dragpan scrollzoom pinchzoom', () => (this.userMoved = true))
    cy.on('dragfree', 'node', (event) => {
      this.userMoved = true
      this.setMoved(true)
      this.dragged = null
      this.settleAfterDrag(event.target as NodeSingular)
    })
    // 카드를 끌면 겹치는 카드가 비켜남
    cy.on('drag', 'node', (event) => this.schedulePush(event.target as NodeSingular))
    cy.on('mouseover', 'node', (event) => {
      this.container.style.cursor = 'pointer'
      this.hovered = event.target.id()
      this.handlers.onHover(event.target.id())
    })
    cy.on('mouseout', 'node', this.onLeave)
    this.container.addEventListener('mouseleave', this.onLeave)
    cy.on('tap', 'node', (event) =>
      this.handlers.onNodeTap(
        event.target.id(),
        Boolean((event.originalEvent as MouseEvent | undefined)?.shiftKey),
      ),
    )
    cy.on('tap', (event) => {
      if (event.target === cy) this.handlers.onBackgroundTap()
    })
  }

  /** 자유(fcose) 또는 열(ELK)로 배치 */
  /** @param movable 주면 이 노드만 움직이고 나머지는 그 자리에 고정 (자유 배치) */
  /** @param tidy 정렬 버튼 — 자유 배치면 연결 무리 컴팩트 재정렬 · 화면 비율 타일링, 열 배치면 줄 · 중앙 정렬 */
  /** @param preservePositions true면 fcose가 무작위로 섞지 않고 현재 좌표에서 부드럽게 자리만 벌림 */
  private runLayout(
    addedCount: number,
    movable?: Set<string>,
    tidy = false,
    preservePositions = false,
  ) {
    const cy = this.cy
    this.layout?.stop()
    cy.stop(true)
    const token = ++this.layoutToken
    if (cy.nodes().empty()) return
    this.layoutStartedAt = performance.now()

    const animate = this.laidOut
    const run = (layout: Layouts) => {
      this.layout = layout
      // 배치가 끝나면 직접 화면을 맞춤 (정렬 버튼이면 고른 노드가 있어도 전체를 한눈에 맞춤)
      layout.one('layoutstop', () => {
        if (this.layout !== layout) return
        this.layoutStartedAt = 0
        this.layoutTargets = null
        // 움직이는 도중 필터로 카드가 빠지면 열 제목을 그때 좌표로 맞췄을 수 있어서, 다 놓인 자리로 한 번 더
        if (this.hasColumns) {
          this.setColumns(new Map(cy.nodes().map((node) => [node.id(), node.position()] as const)))
        }
        this.laidOut = true
        // 이 보기 방식의 처음 전체 배치 자리를 기억 (정렬 · 펼침으로 다시 놓은 자리는 기억하지 않음)
        if (addedCount === Infinity && !tidy && this.mode && !this.homeByMode.has(this.mode)) {
          this.homeByMode.set(this.mode, currentPositions(cy))
        }
        this.fit(animate, tidy ? 'all' : 'auto')
      })
      layout.run()
    }

    /**
     * 계산한 자리에서 겹친 카드를 벌린 뒤, 지금 자리에서 그 자리로 움직임
     * @param columns 열 배치 — 열 제목도 벌린 뒤 자리로 (카드와 제목 사이가 어긋나지 않게)
     */
    const moveTo = (positions: Map<string, Point>, columns = false) => {
      const settled = separated(cy, positions, movable, columns)
      if (columns) this.setColumns(settled)
      this.layoutTargets = settled
      run(presetLayout(cy, settled, animate))
    }
    /**
     * 자유 배치 — 움직임 없이 먼저 계산해서 자리만 얻고, 원래 자리로 되돌린 다음 moveTo로 움직임
     * (fcose는 카드끼리 겹치지 않게 막지 못해서, 같은 사람들과 이어진 프로젝트끼리 한 자리에 모이기도 함)
     */
    const free = (count: number, fixed?: NodeCollection, compact = false) => {
      const before = currentPositions(cy)
      const layout = fcoseLayout(cy, count, false, fixed, preservePositions, compact)
      this.layout = layout
      layout.one('layoutstop', () => {
        if (this.layout !== layout || token !== this.layoutToken || cy.destroyed()) return
        const after = currentPositions(cy)
        cy.batch(() => before.forEach((p, id) => cy.getElementById(id).position(p)))
        if (compact) {
          const usableW = Math.max(cy.width() - this.insets.left - this.insets.right, 320)
          const usableH = Math.max(cy.height() - this.insets.top - this.insets.bottom, 240)
          // packFreeComponents가 무리 내부 · 사이 겹침을 이미 해소하므로 추가 separated 검사를 생략함
          const packed = packFreeComponents(cy, after, usableW / usableH)
          this.layoutTargets = packed
          run(presetLayout(cy, packed, animate))
        } else {
          moveTo(after)
        }
      })
      layout.run()
    }

    if (this.mode === 'elk') {
      elkPositions(cy)
        .then((positions) => {
          if (token !== this.layoutToken || cy.destroyed()) return
          // 계산하는 사이 필터로 빠진 노드는 계산한 자리를 기억해 두고 (다시 켜면 그 자리로), 지금 있는 노드만 놓음
          for (const [id, point] of positions) {
            if (this.lastPositions.has(id) && cy.getElementById(id).empty()) {
              this.lastPositions.set(id, point)
            }
          }
          const current = new Map(
            cy
              .nodes()
              .map((node) => [node.id(), positions.get(node.id()) ?? node.position()] as const),
          )
          moveTo(current, true)
        })
        .catch((error: unknown) => {
          // elkjs를 못 불러오면 (네트워크 등) 자유 배치로 대신 놓아 그래프가 멈춰 있지 않게
          console.error('ELK 배치 실패 — 자유 배치로 대신 놓음', error)
          if (token !== this.layoutToken || cy.destroyed()) return
          this.setColumns(null)
          free(Infinity)
        })
    } else {
      this.setColumns(null)
      if (tidy) free(Infinity, undefined, true)
      else free(addedCount, movable && cy.nodes().filter((n) => !movable.has(n.id())))
    }
  }

  /** 새 노드는 이미 있는 이웃 근처에서 나타나게 */
  private spawnPoint(id: string, edges: CanvasEdge[]): Point {
    const cy = this.cy
    for (const edge of edges) {
      if (edge.source !== id && edge.target !== id) continue
      const neighbor = cy.getElementById(edge.source === id ? edge.target : edge.source)
      if (neighbor.nonempty()) {
        const p = neighbor.position()
        return {
          x: p.x + (Math.random() - 0.5) * SPAWN_SPREAD,
          y: p.y + (Math.random() - 0.5) * SPAWN_SPREAD,
        }
      }
    }
    const extent = cy.extent()
    return { x: (extent.x1 + extent.x2) / 2, y: (extent.y1 + extent.y2) / 2 }
  }

  private schedulePush(node: NodeSingular) {
    this.dragged = node
    if (this.pushRaf) return
    this.pushRaf = requestAnimationFrame(() => {
      this.pushRaf = 0
      if (this.dragged && !this.cy.destroyed()) this.pushAway(this.dragged)
    })
  }

  /** 놓은 카드는 그대로 두고, 밀려난 카드가 다른 카드와 겹친 채 남지 않게 한 번 정리 */
  private settleAfterDrag(dropped: NodeSingular) {
    const cy = this.cy
    cy.nodes().stop(true)
    const movable = new Set(cy.nodes().map((node) => node.id()))
    movable.delete(dropped.id())
    const settled = separated(cy, currentPositions(cy), movable, this.hasColumns)
    // 열 제목도 옮긴 카드 자리로 (예전 자리에 남아 다른 카드에 덮이지 않게)
    if (this.hasColumns) this.setColumns(settled)
    // 비켜나는 동안 다른 카드가 돌아오면 도착 자리 기준으로 놓게 (sync의 돌아온 카드 보정)
    this.layoutTargets = settled
    window.clearTimeout(this.settleTimer)
    this.settleTimer = window.setTimeout(() => {
      if (this.layoutTargets === settled) this.layoutTargets = null
    }, SETTLE_MS + 20)
    cy.nodes().forEach((node) => {
      const point = settled.get(node.id())
      const { x, y } = node.position()
      if (point && (point.x !== x || point.y !== y)) {
        node.animate({ position: point }, { duration: SETTLE_MS, easing: 'ease-out' })
      }
    })
  }

  /** 끄는 카드와 겹치거나 라벨 공간을 침범하는 카드를 덜 겹친 쪽으로 부드럽게 밀어냄 */
  private pushAway(dragged: NodeSingular) {
    const p = dragged.position()
    const [w, h] = cardSizeOf(
      dragged.data('kind') as NodeKind,
      dragged.data('name') as string | undefined,
    )
    this.cy.nodes().forEach((other) => {
      if (other.same(dragged)) return
      const q = other.position()
      const [ow, oh] = cardSizeOf(
        other.data('kind') as NodeKind,
        other.data('name') as string | undefined,
      )
      // 배치(separated)와 같은 기준 — 줄 배치의 '협업' 옆 카드는 좁은 틈 그대로 두고 밀지 않음
      let gap = PUSH_GAP
      dragged.edgesWith(other).forEach((edge) => {
        const labelGap = edgeLabelGap(edge.data('type'), edge.data('label'), this.hasColumns)
        if (labelGap !== undefined) gap = Math.max(gap, labelGap)
      })
      const dx = q.x - p.x
      const dy = q.y - p.y
      const overlapX = (w + ow) / 2 + gap - Math.abs(dx)
      const overlapY = (h + oh) / 2 + gap - Math.abs(dy)
      if (overlapX <= 0 || overlapY <= 0) return
      const position =
        overlapX < overlapY
          ? { x: q.x + (dx < 0 ? -1 : 1) * overlapX, y: q.y }
          : { x: q.x, y: q.y + (dy < 0 ? -1 : 1) * overlapY }
      other.stop()
      other.animate({ position }, { duration: 180, easing: 'ease-out' })
    })
  }

  /** 이동 · 확대 · 노드 이동이 한 프레임에 여러 번 와도 카드는 한 번만 옮김 */
  private schedulePlace() {
    if (this.placeRaf) return
    this.placeRaf = requestAnimationFrame(() => {
      this.placeRaf = 0
      if (!this.cy.destroyed()) this.placeCards()
    })
  }

  /** 카드 층을 화면 이동 · 확대에 맞추고, 노드가 움직였을 때만 개별 카드 좌표를 갱신 */
  private placeCards() {
    const cy = this.cy
    const pan = cy.pan()
    const zoom = cy.zoom()
    for (const viewport of this.viewports)
      viewport.style.transform = `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`
    // 멀리서 보면 카드 제목을 키움 — 0.1 단위 반올림 후 값이 바뀔 때만 CSS 변수를 갱신해 줌 중 리플로우를 최소화
    const nameScale = Math.min(NAME_SCALE_MAX, Math.max(1, READABLE_ZOOM / zoom))
    const nextNameScale = (Math.round(nameScale * 10) / 10).toFixed(1)
    if (nextNameScale !== this.lastNameScale) {
      this.lastNameScale = nextNameScale
      for (const viewport of this.viewports)
        viewport.style.setProperty('--name-scale', nextNameScale)
    }
    // 많이 축소되면 강조 카드만 키움 — 0.1 단위로 바뀔 때만 (카드 · 누르는 자리 · 선 이름 자리 같이)
    this.setFocusScale(focusScaleAt(zoom))
    // 일정 이상 축소되면 작은 보조 줄(코드 · 종류)을 숨겨 제목이 카드 높이를 꽉 채우며 커지게
    const zoomedOut = nameScale > 1.25
    if (zoomedOut !== this.lastZoomedOut) {
      this.lastZoomedOut = zoomedOut
      for (const viewport of this.viewports) viewport.toggleAttribute('data-zoomed-out', zoomedOut)
    }
    if (this.cardDomDirty) {
      this.cardDomDirty = false
      const previous = new Set(this.cardElCache.map((entry) => entry.el))
      this.cardElCache = []
      const cards = this.viewports.flatMap((viewport) => [
        ...viewport.querySelectorAll<HTMLElement>(`[${CARD_ID_ATTR}]`),
      ])
      for (const el of cards) {
        const id = el.getAttribute(CARD_ID_ATTR)
        if (!id) continue
        this.cardElCache.push({ id, el })
        // 새로 그려진 카드 요소는 아직 자리 · 확대 표시가 없으니 다시 씀 (그대로인 카드는 건드리지 않음)
        if (!previous.has(el)) {
          this.cardsDirty = true
          el.toggleAttribute(ENLARGED_ATTR, this.enlargedIds.has(id) && this.focusScale > 1)
        }
      }
    }
    // 크게 보일 카드만 data-enlarged (카드 CSS가 위로 올림) — 크기는 아래에서 transform 끝에 scale로
    if (this.enlargedDirty) {
      this.enlargedDirty = false
      this.cardsDirty = true
      for (const { id, el } of this.cardElCache) {
        el.toggleAttribute(ENLARGED_ATTR, this.enlargedIds.has(id) && this.focusScale > 1)
      }
    }
    if (this.cardsDirty) {
      this.cardsDirty = false
      for (let i = 0; i < this.cardElCache.length; i++) {
        const { id, el } = this.cardElCache[i]!
        const node = cy.getElementById(id)
        if (node.empty()) continue
        const p = node.position()
        const [w, h] = cardSizeOf(
          node.data('kind') as NodeKind,
          node.data('name') as string | undefined,
        )
        // scale은 translate 뒤에 둬야 자리는 그대로 두고 카드 가운데 기준으로만 커짐
        const scale = this.enlargedIds.has(id) ? this.focusScale : 1
        const transform = `translate3d(${p.x - w / 2}px, ${p.y - h / 2}px, 0)${scale > 1 ? ` scale(${scale})` : ''}`
        // 자리 · 배율이 그대로인 카드는 다시 쓰지 않음 (강조 카드 하나가 바뀌어도 전부 다시 쓰지 않게)
        if (this.cardTransforms.get(el) !== transform) {
          el.style.transform = transform
          this.cardTransforms.set(el, transform)
        }
        if (el.style.visibility !== 'visible') el.style.visibility = 'visible'
      }
    }
    // 카드가 움직이거나 확대가 바뀌면 선 이름 자리도 다시 (화면만 끌었을 때는 그대로)
    if (this.labelsDirty) {
      this.labelsDirty = false
      placeEdgeLabels(cy, this.labelFont)
    }
    // 보통 · 흐린 선은 화면이 움직이거나 노드 · 강조가 바뀔 때마다 밑 캔버스에 다시 그림
    drawBaseEdges(this.baseEdges, cy, this.baseEdgeLook)
    this.version++
    this.listeners.forEach((listener) => listener())
  }

  /** 강조 카드 배율을 바꾸고 노드 크기 · 카드 · 선 이름 자리를 다시 잡게 표시 */
  private setFocusScale(scale: number) {
    if (scale === this.focusScale) return
    this.focusScale = scale
    if (this.applyFocusScale()) {
      this.labelsDirty = true
      this.enlargedDirty = true
    }
  }

  /** 강조 카드의 Cytoscape 노드 크기를 지금 배율로 (카드 요소는 placeCards가 scale로). 바뀐 게 있으면 true */
  private applyFocusScale() {
    let changed = false
    this.cy.batch(() => {
      this.cy.nodes().forEach((node) => {
        const scale = this.enlargedIds.has(node.id()) ? this.focusScale : 1
        if ((node.data('scale') ?? 1) === scale) return
        node.data('scale', scale)
        changed = true
      })
    })
    return changed
  }

  /** 열 배치일 때 열마다 맨 위에 종류 이름 (자유 배치면 지움) */
  private setColumns(positions: Map<string, Point> | null) {
    this.hasColumns = positions !== null
    this.handlers.onColumns(positions ? columnHeads(this.cy, positions) : [])
  }
}
