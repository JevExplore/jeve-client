import * as THREE from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'

import type { CanvasEdge, CanvasNode, NodeLook } from '../../../utils/looks'
import type { Insets } from '../viewport'
import {
  INTRO_DURATION_MS,
  INTRO_START_VIEW,
  introCamera,
  introEdges,
  introLayer,
  lerp,
} from './layered-intro'
import {
  DENSE_LAYER_THRESHOLD,
  DRAWN_SCALE,
  drawnWidth,
  LAYER_Y,
  LAYERS,
  layerOf,
  layoutLayers,
  PLANE_GROW,
  type LayerId,
  type Point3,
} from './layered-layout'

/** 카드 · 층 이름표를 찾는 속성 (React가 그린 DOM에 붙임) */
export const LAYER_NODE_ATTR = 'data-layer-node'
export const LAYER_HOVER_ATTR = 'data-layer-hover'
export const LAYER_LABEL_ATTR = 'data-layer-label'
/** 호버 시 LayerNodeChip 내부 확대 배율 (가장자리 잘림 보정에 함께 사용) */
export const CHIP_HOVER_SCALE = 1.08

/** 처음 보는 각도 — 앞에서 조금 내려다봄 (theta: 수평, phi: 위에서부터) */
const VIEW = { theta: Math.PI / 2 - 0.3, phi: 1.1 }
/** 한 층만 집중 보기 각도 — 거의 정면 위에서 내려다봐 그 층 카드가 앞뒤로 겹치지 않게 */
const LAYER_VIEW = { theta: Math.PI / 2, phi: 0.2 }
const FOV = 38
const MIN_RADIUS = 220
const MAX_RADIUS = 9000
/** 당기고 밀 때 밀집 층 카드 크기가 따라 바뀌는 범위 */
const ZOOM_SCALE = { min: 0.72, max: 1.25 }
/** 여유 있는 층(카드 수가 적은 층)의 최소 카드 배율 — 빈 공간이 충분한데 작게 쪼그라들지 않게 */
const SPARSE_MIN_SCALE = 0.9
/** 이 수보다 노드가 많은 층을 밀집 층으로 보고 투영 비율 상한 · 글자 보정 적용 (배치와 같은 기준이라 layered-layout에 둠) */
export { DENSE_LAYER_THRESHOLD }
/** 맞출 때 카드 크기만큼 둘레를 더 봄 (월드 좌표 — 최대 칩 폭 176의 절반, y는 맨 위 · 아래 층 카드가 반쯤 잘리지 않게) */
const FIT_PAD = { x: 88, y: 48, z: 28 }
/** 화면 맞춤에 쓰는 노드 자리 + 좌우 여유 */
type FitSample = Point3 & { halfX: number }
/** 전체 맞춤 때 판 왼쪽에 붙는 층 이름표 자리 (px) */
const LABEL_ROOM = 72
/** 한 층 집중 보기 때 왼쪽 고정 층 이동 메뉴가 차지하는 여백 (px) */
const FOCUS_RAIL_ROOM = 160
/** 고른 노드에 맞출 때 이보다 가까이는 안 당김 (이웃이 적으면 카드 몇 개만 화면을 꽉 채움) */
const FOCUS_MIN_RADIUS = 720
/** 움직임이 이 값보다 작으면 멈춘 것으로 봄 (그리기를 쉼) */
const SETTLE = 0.05
/** 누른 뒤 이만큼(px) 안 움직였으면 끌기가 아니라 누르기 */
const TAP_SLOP = 5
/** 입장 카메라가 이만큼 진행한 뒤 들어온 맞춤은 입장이 끝난 뒤에 옮김 */
const LATE_FIT_CAM = 0.85

/**
 * 선 굵기(px) — 고른 노드에 이어진 선(near)은 빨간 연결선과 같은 굵기 · 간격의 진한 회색 점선.
 * 빨간 연결선(path · nearPath)은 자유 · 줄 보기의 화면 굵기(전체 보기 기준 약 1px)에 가깝게 가는 점선
 */
const WIDTH = { base: 1.2, path: 1.2, near: 1.2, nearPath: 1.2 }
/**
 * 바탕색에 섞는 비율 — 평소 · 흐린 선은 옅게, 고른 노드와 이어진 회색 선은 선명하게.
 * 빨간 연결선은 (거의) 불투명 — 옅게 하면 층 판 · 카드 사이에서 묻힘 (대신 1px로 가늘게)
 */
const ALPHA = { dim: 0.06, normal: 0.2, path: 0.9, near: 0.92, nearPath: 1 }

/** 위아래로 돌릴 수 있는 범위 — 막지 않고, 바로 위 · 아래에서 카메라가 뒤집히지 않을 만큼만 남김 */
const PHI_RANGE = { min: 0.02, max: Math.PI - 0.02 }
/** 고른 것 · 강조한 것은 다른 카드에 가리지 않게 맨 위로 (깊이 순서 위에 더함) */
/** 카드 겹침 순서에서 같은 깊이로 보는 폭 (월드 좌표) — 같은 줄 계산 오차만 묶고, 앞뒤 줄은 늘 나뉨 */
const DEPTH_BUCKET = 2
const LIFT: Record<NodeLook, number> = { sel: 2000, hit: 1500, near: 1000, normal: 0, dim: 0 }
/**
 * 고른 노드에 이어진 선(near · nearPath)만 따로 그리는 캔버스의 z-index.
 * 카드 z-index는 깊이(0~1000) + LIFT라서, 이 높이면 흐린 카드(LIFT 0) 위에 깔림
 */
const TOP_EDGE_Z = String(LIFT.near)
/**
 * 흐리지 않은 카드는 전부 선 캔버스 위로 — 고른 노드가 있으면 흐리지 않은 카드는 그 노드와 이어진 카드뿐인데,
 * 인물이 아닌 이웃(프로젝트 · 고객사)은 look이 normal(LIFT 0)이라 그대로 두면 선이 카드 위로 지나감.
 * 깊이 0이어도 캔버스보다 높게 +1. 흐린 카드는 여러 장 겹치면 선을 덮어서 선 아래에 그대로 둠
 */
const LIFT_OVER_EDGE = LIFT.near + 1

/** 배치 입력이 바뀌었는지 판별 — 강조(look)만 바뀌면 layoutLayers를 다시 돌리지 않음 */
function layoutSignature(nodes: CanvasNode[], edges: CanvasEdge[]) {
  const nodePart = nodes
    .map((n) => `${n.id}\0${n.kind}\0${n.cluster ? `1:${n.cluster.hubName}` : `0:${n.name}`}`)
    .join('\n')
  const edgePart = edges.map((e) => `${e.id}\0${e.source}\0${e.target}`).join('\n')
  return `${nodePart}\x1e${edgePart}`
}

interface CameraPose {
  target: THREE.Vector3
  theta: number
  phi: number
  radius: number
}

interface Handlers {
  onBackgroundTap: () => void
  /** 카드를 끌어 옮겼는지 바뀜 ('처음으로' 버튼을 켜는 조건) */
  onMovedChange?: (moved: boolean) => void
}

interface Tokens {
  line: THREE.Color
  near: THREE.Color
  path: THREE.Color
  page: THREE.Color
  border: THREE.Color
  plane: Record<LayerId, THREE.Color>
}

function readTokens(el: HTMLElement): Tokens {
  const css = getComputedStyle(el)
  const color = (name: string) => new THREE.Color(css.getPropertyValue(name).trim() || '#999')
  return {
    line: color('--border-color-strong'),
    // 고른 노드에 이어진 선 — 진한 회색 점선
    near: color('--color-gray-600'),
    path: color('--color-graph-person'),
    page: color('--background-color-page'),
    border: color('--border-color-default'),
    plane: {
      org: color('--color-graph-client-subtle'),
      work: color('--color-graph-project-subtle'),
      people: color('--background-color-surface'),
      skill: color('--color-graph-skill-subtle'),
    },
  }
}

/** 선 묶음 하나 (굵기 · 점선이 같은 것끼리) */
class EdgeBatch {
  private geometry = new LineSegmentsGeometry()
  readonly material: LineMaterial
  readonly mesh: LineSegments2
  edges: CanvasEdge[] = []
  colors: number[] = []

  private readonly onTop: boolean

  constructor(width: number, dashed: boolean, onTop = false) {
    this.onTop = onTop
    this.material = new LineMaterial({
      linewidth: width,
      vertexColors: true,
      dashed,
      // 점선 간격은 장면 좌표 단위라 전체 보기에서 화면으로 1/4~1/5 크기 — 자유 · 줄 보기 점선과 비슷하게 보이도록 크게
      dashSize: 10,
      gapSize: 10,
      worldUnits: false,
      // 반투명 층 판과 같은 투명 렌더링 패스에 넣어 renderOrder가 적용되도록 함
      transparent: onTop,
      depthTest: !onTop,
      depthWrite: !onTop,
    })
    this.mesh = new LineSegments2(this.geometry, this.material)
    this.mesh.visible = false
    // 위에 그리는 선은 판 위로, 나머지는 판 채움(-1)보다 먼저 — 입장 중 투명 패스로 옮겨도 판과 겹친 모습이 끝난 뒤와 같게
    this.mesh.renderOrder = onTop ? 10 : -2
  }

  set(edges: CanvasEdge[], colorOf: (edge: CanvasEdge) => THREE.Color) {
    this.edges = edges
    this.colors = edges.flatMap((edge) => {
      const c = colorOf(edge)
      return [c.r, c.g, c.b, c.r, c.g, c.b]
    })
  }

  /**
   * 끝점이 움직이거나 색이 바뀌면 반영 (선분 수가 같으면 기존 버퍼를 재사용해 할당을 줄임)
   * progress가 1보다 작으면 가운데 층에 가까운 끝에서 바깥 끝 쪽으로 그만큼만 그림 (입장 애니메이션)
   */
  update(at: (id: string) => Point3 | undefined, progress = 1) {
    // 아직 뻗기 전이면 버퍼를 채우지 않고 숨기기만 함
    if (progress <= 0) {
      this.mesh.visible = false
      return
    }
    const points: number[] = []
    const colors: number[] = []
    const src = this.colors
    for (let i = 0; i < this.edges.length; i++) {
      const edge = this.edges[i]!
      const a = at(edge.source)
      const b = at(edge.target)
      if (!a || !b) continue
      if (progress < 1) {
        const [from, to] =
          Math.abs(a.y - LAYER_Y.work) <= Math.abs(b.y - LAYER_Y.work) ? [a, b] : [b, a]
        points.push(
          from.x,
          from.y,
          from.z,
          lerp(from.x, to.x, progress),
          lerp(from.y, to.y, progress),
          lerp(from.z, to.z, progress),
        )
      } else {
        points.push(a.x, a.y, a.z, b.x, b.y, b.z)
      }
      const o = i * 6
      colors.push(src[o]!, src[o + 1]!, src[o + 2]!, src[o + 3]!, src[o + 4]!, src[o + 5]!)
    }
    this.mesh.visible = points.length > 0
    if (points.length === 0) return
    const segmentCount = points.length / 6
    const positions = this.geometry.getAttribute('instanceStart') as
      THREE.InterleavedBufferAttribute | undefined
    const shades = this.geometry.getAttribute('instanceColorStart') as
      THREE.InterleavedBufferAttribute | undefined
    if (positions && shades && this.geometry.instanceCount === segmentCount) {
      positions.data.array.set(points)
      shades.data.array.set(colors)
      positions.data.needsUpdate = true
      shades.data.needsUpdate = true
      this.geometry.computeBoundingSphere()
    } else {
      this.geometry.dispose()
      const geometry = new LineSegmentsGeometry()
      geometry.setPositions(points)
      geometry.setColors(colors)
      this.geometry = geometry
      this.mesh.geometry = geometry
    }
    if (this.material.dashed) this.mesh.computeLineDistances()
  }

  /** 입장 애니메이션 동안만 선 전체 진하기를 조절 (끝나면 원래 렌더링 패스로 되돌림) */
  fade(alpha: number | null) {
    const transparent = alpha !== null || this.onTop
    if (this.material.transparent !== transparent) {
      this.material.transparent = transparent
      this.material.needsUpdate = true
    }
    this.material.opacity = alpha ?? 1
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}

/**
 * 2.5D 다층 평면 그래프 — Three.js로 층 판 · 선을 그리고, 카드(DOM)는 화면 좌표로 옮겨 겹침
 * 끌면 돌리고, 휠로 당기고, 빈 곳을 누르면 고른 것을 풂 (카드 누르기 · 올리기는 React가 받음)
 */
export class LayeredScene {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  /** 고른 노드에 이어진 선만 카드 사이(TOP_EDGE_Z)에 그리는 두 번째 캔버스 — 흐린 카드에 가려 묻히지 않게 */
  private readonly topRenderer: THREE.WebGLRenderer
  private readonly topScene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 10, 30000)
  private readonly tokens: Tokens
  private readonly planes = new THREE.Group()
  private readonly planeMaterials = new Map<
    LayerId,
    { fill: THREE.MeshBasicMaterial; border: THREE.LineBasicMaterial }
  >()
  /** 층 판 메시 — 입장 애니메이션 때 높이 · 크기를 직접 옮김 */
  private readonly planeMeshes = new Map<
    LayerId,
    { fill: THREE.Mesh; border: THREE.LineSegments }
  >()
  /**
   * 입장 애니메이션 — 처음 열릴 때 한 번, 가운데 층에서 위아래 층이 갈라지고 카드 · 선이 퍼짐
   * goal은 끝났을 때 카메라 자리 (도중에 fit이 들어오면 여기만 바꿈)
   */
  private intro: {
    start: number
    /** 마지막으로 그린 진행도 */
    raw: number
    goal: CameraPose
    /** 도중에 맞춤이 들어왔을 때 그 순간의 카메라 · 카메라 진행도 (없으면 정면 시작 자리에서 출발) */
    from: { pose: CameraPose; cam: number } | null
    /** 거의 다 끝났을 때 들어온 맞춤 — 남은 구간이 짧아 튀므로 입장이 끝난 뒤 평소처럼 옮김 */
    fitAfter: CameraPose | null
  } | null = null
  /** 입장 애니메이션 중 층별 높이 · 카드 · 이름표 진하기 (placeOverlay가 씀) */
  private introLayerY = new Map<LayerId, number>()
  private introHandled = false
  private introNodeAlpha = new Map<LayerId, number>()
  private introLabelAlpha = new Map<LayerId, number>()
  private readonly batches = {
    base: new EdgeBatch(WIDTH.base, false, false),
    path: new EdgeBatch(WIDTH.path, true, false),
    near: new EdgeBatch(WIDTH.near, true, true),
    nearPath: new EdgeBatch(WIDTH.nearPath, true, true),
  }

  private handlers: Handlers = { onBackgroundTap: () => {} }
  private claimIntro: () => boolean = () => true
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }

  /** 지금 자리(그리는 자리) · 가야 할 자리 — 펼치면 새 자리로 미끄러지듯 옮김 */
  private current = new Map<string, Point3>()
  private goal = new Map<string, Point3>()
  /** 배치가 정한 자리 (끌어 옮긴 것 빼고) — 정렬하면 여기로 돌아감 */
  private laidOut = new Map<string, Point3>()
  /** 끌어 옮긴 노드의 자리 (제 층 판 위 x · z) — 정렬 전까지, 펼쳐도 그대로 */
  private pinned = new Map<string, { x: number; z: number }>()
  /** 층 집중 보기 중에 끌어 옮긴 자리 — 집중 보기는 그 층을 잠깐 정렬해 보여 주므로, 나가면 버리고 원래 옮겨 둔 자리(pinned)로 돌아감 */
  private focusPins = new Map<string, { x: number; z: number }>()
  private nodes: CanvasNode[] = []
  private edges: CanvasEdge[] = []
  private focusedLayer: LayerId | null = null
  private layoutKey = ''
  private half = { x: 260, z: 180 }
  /** 노드가 있는 층 (빈 층은 판을 안 그리고 맞출 때도 뺌 — 층 높이는 그대로 둬서 펼쳐도 자리가 안 바뀜) */
  private filled: LayerId[] = []

  // 카메라 (target 둘레 구면 좌표) · 가야 할 값
  private target = new THREE.Vector3()
  private theta = VIEW.theta
  private phi = VIEW.phi
  private radius = 1400
  private zoomListener: ((percent: number) => void) | null = null
  private lastZoomPercent = -1
  private view: { target: THREE.Vector3; theta: number; phi: number; radius: number } | null = null
  /** 사용자가 돌리거나 끌거나 확대했는지 — 했으면 여백이 바뀌어도 보던 화면을 그대로 둠 (맞추면 다시 false) */
  private userMoved = false
  /** 마지막 맞춤 대상 (빈 배열이면 전체) — 여백이 바뀌어 다시 맞출 때 같은 대상으로 */
  private lastFitIds: string[] = []

  private frame = 0
  private dirty = true
  /** 끌기 — rotate: 돌리기 (왼쪽), pan: 옮기기 (오른쪽 · 가운데 · Shift+왼쪽) */
  private drag: {
    x: number
    y: number
    moved: number
    id: number
    mode: 'rotate' | 'pan'
  } | null = null
  /** 카드 끌기 — 제 층 판 위로만 옮김. grab: 누른 곳과 카드 가운데의 차이 (월드) */
  private nodeDrag: {
    id: string
    pointerId: number
    x: number
    y: number
    moved: number
    grab: { x: number; z: number } | null
  } | null = null
  /** 카드를 끌고 놓으면 바로 뒤 click은 누르기가 아님 */
  private swallowClick = false
  private readonly raycaster = new THREE.Raycaster()
  private tooltip: { el: HTMLElement; id: string } | null = null
  private collapse: { el: HTMLElement; id: string } | null = null
  /** overlay에 마지막으로 적용한 글자 보정 배율 — 값이 바뀔 때만 CSS 변수를 갱신해 매 프레임 텍스트 리플로우 방지 */
  private lastTextScale = ''
  /** 매 프레임 querySelectorAll · offsetWidth/Height 측정과 Map 생성을 피하기 위한 캐시 */
  private domDirty = true
  private nodeElCache: {
    id: string
    el: HTMLElement
    dense: boolean
    lift: number
    lastZIndex: string
    lastVisible: boolean | null
  }[] = []
  private nodeElById = new Map<string, HTMLElement>()
  private labelElCache: { el: HTMLElement; id: LayerId; width: number; height: number }[] = []
  private denseById = new Map<string, boolean>()
  private lookById = new Map<string, NodeLook>()
  private layerById = new Map<string, LayerId>()
  private hoveredCardWidth = 0
  private hoveredCardId: string | null = null
  private collapseCardHeight = 0
  private tooltipCardHeight = 0
  private readonly tmpV = new THREE.Vector3()
  private readonly tmpViewPos = new THREE.Vector3()

  private readonly host: HTMLElement
  private readonly overlay: HTMLElement

  constructor(host: HTMLElement, overlay: HTMLElement) {
    this.host = host
    this.overlay = overlay
    this.tokens = readTokens(host)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    // 레티나에서 1.5배로 그려 늘리면 가는 선이 번져 2D보다 두껍고 흐리게 보여서 2배까지 그림
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.domElement.style.display = 'block'
    host.prepend(this.renderer.domElement)
    this.topRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.topRenderer.setPixelRatio(this.renderer.getPixelRatio())
    Object.assign(this.topRenderer.domElement.style, {
      position: 'absolute',
      top: '0',
      left: '0',
      pointerEvents: 'none',
      zIndex: TOP_EDGE_Z,
    })
    // 카드 overlay와 같은 쌓임 맥락에 두어야 카드 z-index 사이에 끼움 (host 바로 뒤 형제)
    host.after(this.topRenderer.domElement)
    this.scene.add(this.planes)
    this.scene.add(this.batches.base.mesh, this.batches.path.mesh)
    this.topScene.add(this.batches.near.mesh, this.batches.nearPath.mesh)
    this.resize()

    host.addEventListener('pointerdown', this.onPointerDown)
    overlay.addEventListener('pointerdown', this.onNodePointerDown)
    // 끌고 놓은 뒤의 click이 React 카드 누르기까지 가지 않게 (위쪽 루트까지 안 올라가게 여기서 막음)
    overlay.addEventListener('click', this.onOverlayClick, true)
    window.addEventListener('pointermove', this.onPointerMove)
    window.addEventListener('pointerup', this.onPointerUp)
    host.addEventListener('wheel', this.onWheel, { passive: false })
    // 카드 위에서 굴려도 당기기 (카드는 누르기 · 올리기를 받느라 바탕까지 휠이 안 감)
    overlay.addEventListener('wheel', this.onWheel, { passive: false })
    host.addEventListener('contextmenu', this.onContextMenu)
    overlay.addEventListener('contextmenu', this.onContextMenu)
    this.invalidate()
  }

  configure({
    handlers,
    insets,
    claimIntro,
  }: {
    handlers: Handlers
    insets: Insets
    /** 입장을 재생해도 되는지 — 같은 검색 결과에서 이미 재생했으면 false (보기를 바꿔 장면이 새로 생겨도 한 번만) */
    claimIntro?: () => boolean
  }) {
    this.handlers = handlers
    const prev = this.insets
    const insetsChanged =
      insets.top !== prev.top ||
      insets.right !== prev.right ||
      insets.bottom !== prev.bottom ||
      insets.left !== prev.left
    this.insets = insets
    this.claimIntro = claimIntro ?? (() => true)
    // 머리 · 도구 모음 자리를 다시 재서 여백이 바뀌면, 돌리거나 확대하지 않은 화면은 새 여백으로 다시 맞춤 (2D와 같게)
    if (insetsChanged && !this.userMoved && this.nodes.length > 0 && !this.intro) {
      this.fit(this.lastFitIds, false)
    }
  }

  /** 노드 · 선이 바뀌면 필요할 때만 다시 배치하고, 선 색 · 강조는 매번 갱신 */
  sync(nodes: CanvasNode[], edges: CanvasEdge[]) {
    const first = this.nodes.length === 0
    this.nodes = nodes
    this.edges = edges

    const nextKey = layoutSignature(nodes, edges)
    if (first || nextKey !== this.layoutKey) {
      // 입장 도중 결과가 바뀌면 애니메이션은 끝내고 평소처럼 새 자리로 옮김
      if (!first) this.finishIntro()
      this.layoutKey = nextKey
      const layout = layoutLayers(nodes, edges)
      this.laidOut = layout.positions
      // 판이 줄어들면 이전에 가장자리로 옮겨 둔 카드가 판 밖으로 나가지 않게 새 판 경계 안으로 보정
      for (const pin of [...this.pinned.values(), ...this.focusPins.values()]) {
        pin.x = THREE.MathUtils.clamp(pin.x, -layout.halfX, layout.halfX)
        pin.z = THREE.MathUtils.clamp(pin.z, -layout.halfZ, layout.halfZ)
      }
      this.goal = this.withPins()
      // 새 노드는 이어진 노드 자리에서 나와서 퍼지게 (첫 배치거나 이어진 노드가 없으면 제자리)
      for (const [id, p] of layout.positions) {
        if (this.current.has(id)) continue
        if (first) {
          this.current.set(id, { ...p })
          continue
        }
        const from = edges
          .map((e) => (e.source === id ? e.target : e.target === id ? e.source : null))
          .map((other) => (other ? this.current.get(other) : undefined))
          .find((q) => q !== undefined)
        this.current.set(id, from ? { x: from.x, y: p.y, z: from.z } : { ...p })
      }
      for (const id of [...this.current.keys()]) if (!this.goal.has(id)) this.current.delete(id)

      const filled = LAYERS.map(({ id }) => id).filter((id) =>
        nodes.some((node) => layerOf(node.kind) === id),
      )
      if (
        layout.halfX !== this.half.x ||
        layout.halfZ !== this.half.z ||
        filled.join() !== this.filled.join() ||
        first
      ) {
        this.half = { x: layout.halfX, z: layout.halfZ }
        this.filled = filled
        this.buildPlanes()
      }
    }

    this.rebuildNodeMeta()
    this.domDirty = true
    this.applyEdgeStyles()
    this.updateEdges()
    if (first) this.fit([], false)
    // 입장은 이 장면이 처음 노드를 받았을 때 한 번만 (빈 결과에서 돌아와도 다시 안 함)
    if (!this.introHandled && nodes.length > 0) {
      this.introHandled = true
      this.startIntro()
    }
    this.invalidate()
  }

  /** 처음 열릴 때 입장 애니메이션 시작 (움직임 줄이기를 켠 사용자는 바로 최종 상태) */
  private startIntro() {
    // 가운데(사업 · 프로젝트) 층이 비면 처음 장면이 빈 화면이라 재생 안 함 (필터로 다 숨긴 경우)
    if (!this.filled.includes('work')) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    if (!this.claimIntro()) return
    this.intro = {
      start: performance.now(),
      raw: 0,
      from: null,
      fitAfter: null,
      goal: {
        target: this.target.clone(),
        theta: this.theta,
        phi: this.phi,
        radius: this.radius,
      },
    }
    // 첫 그림부터 시작 상태로 (최종 상태가 한 번 번쩍이지 않게)
    this.applyIntro(0)
  }

  /** 입장 애니메이션 한 장면 — raw: 0 ~ 1 */
  private applyIntro(raw: number) {
    const intro = this.intro!
    intro.raw = raw
    const cam = introCamera(raw)
    const { goal, from } = intro
    this.view = null
    if (from) {
      // 맞춤이 들어온 순간의 카메라에서 남은 구간 동안 새 목표로 (같은 이징 꼬리를 이어 씀)
      const t = from.cam >= 1 ? 1 : Math.max(0, (cam - from.cam) / (1 - from.cam))
      this.target.lerpVectors(from.pose.target, goal.target, t)
      this.theta = lerp(from.pose.theta, goal.theta, t)
      this.phi = lerp(from.pose.phi, goal.phi, t)
      this.radius = lerp(from.pose.radius, goal.radius, t)
    } else {
      this.target.copy(goal.target)
      this.theta = lerp(INTRO_START_VIEW.theta, goal.theta, cam)
      this.phi = lerp(INTRO_START_VIEW.phi, goal.phi, cam)
      this.radius = lerp(goal.radius * INTRO_START_VIEW.radiusRatio, goal.radius, cam)
    }

    const baseFill = 0.62
    const baseBorder = 0.9
    const spreadOf = new Map<LayerId, number>()
    for (const { id } of LAYERS) {
      const t = introLayer(raw, id)
      const y = lerp(LAYER_Y.work, LAYER_Y[id], t.rise)
      this.introLayerY.set(id, y)
      this.introNodeAlpha.set(id, t.nodeAlpha)
      this.introLabelAlpha.set(id, t.labelAlpha)
      spreadOf.set(id, t.spread)
      const mesh = this.planeMeshes.get(id)
      const mats = this.planeMaterials.get(id)
      if (!mesh || !mats) continue
      for (const part of [mesh.fill, mesh.border]) {
        part.position.y = y - 1
        part.scale.set(t.scale, t.scale, 1)
      }
      mats.fill.opacity = baseFill * t.planeAlpha
      mats.border.opacity = baseBorder * t.planeAlpha
    }

    for (const [id, p] of this.current) {
      const g = this.goal.get(id)
      const layer = this.layerById.get(id)
      if (!g || !layer) continue
      const spread = spreadOf.get(layer) ?? 1
      p.x = g.x * spread
      p.y = this.introLayerY.get(layer) ?? g.y
      p.z = g.z * spread
    }

    const edges = introEdges(raw)
    for (const batch of Object.values(this.batches)) batch.fade(edges.alpha)
    this.updateEdges(edges.progress)
    this.dirty = true
  }

  /** 입장 애니메이션을 끝내고 판 · 카드 · 선 · 카메라를 정확히 최종 상태로 */
  /** smooth: 끝까지 재생돼 끝난 경우 — 마지막에 들어온 맞춤으로 부드럽게 옮김 (끊었으면 바로 맞춤) */
  private finishIntro(smooth = false) {
    const intro = this.intro
    if (!intro) return
    this.intro = null
    this.introLayerY.clear()
    this.introNodeAlpha.clear()
    this.introLabelAlpha.clear()
    for (const [id, { fill, border }] of this.planeMeshes) {
      for (const part of [fill, border]) {
        part.position.y = LAYER_Y[id] - 1
        part.scale.set(1, 1, 1)
      }
    }
    this.applyPlaneOpacities()
    for (const id of this.current.keys()) {
      const g = this.goal.get(id)
      if (g) this.current.set(id, { ...g })
    }
    for (const batch of Object.values(this.batches)) batch.fade(null)
    this.updateEdges()
    this.target.copy(intro.goal.target)
    this.theta = intro.goal.theta
    this.phi = intro.goal.phi
    this.radius = intro.goal.radius
    // 카드 · 이름표에 넣은 진하기를 지워 원래 흐림(dim · muted) 스타일이 그대로 먹게 (끝날 때 한 번만 찾음)
    const faded = this.overlay.querySelectorAll<HTMLElement>(
      `[${LAYER_NODE_ATTR}], [${LAYER_LABEL_ATTR}]`,
    )
    for (const el of faded) el.style.opacity = ''
    if (intro.fitAfter) this.moveCamera(intro.fitAfter, smooth)
    this.invalidate()
  }

  /** 노드별 밀집 층 여부 · 강조 상태 캐시 (매 프레임 Map 재할당 방지) */
  private rebuildNodeMeta() {
    const layerCounts = new Map<LayerId, number>()
    for (const node of this.nodes) {
      const layer = layerOf(node.kind)
      layerCounts.set(layer, (layerCounts.get(layer) ?? 0) + 1)
    }
    this.denseById.clear()
    this.lookById.clear()
    this.layerById.clear()
    for (const node of this.nodes) {
      this.layerById.set(node.id, layerOf(node.kind))
      this.denseById.set(
        node.id,
        (layerCounts.get(layerOf(node.kind)) ?? 0) > DENSE_LAYER_THRESHOLD,
      )
      this.lookById.set(node.id, node.look)
    }
  }

  /** DOM 노드 · 층 이름표 · 툴팁/액션 카드 높이를 한 번만 측정해 캐시 (드래그 · 회전 중 강제 리플로우 제거) */
  private refreshDomCache() {
    this.domDirty = false
    this.nodeElCache = []
    this.nodeElById.clear()
    this.hoveredCardId = null
    this.hoveredCardWidth = 0

    const nodeEls = this.overlay.querySelectorAll<HTMLElement>(`[${LAYER_NODE_ATTR}]`)
    for (const el of nodeEls) {
      const id = el.getAttribute(LAYER_NODE_ATTR)!
      const dense = this.denseById.get(id) ?? false
      const look = this.lookById.get(id) ?? 'normal'
      const lift = look === 'dim' ? LIFT.dim : Math.max(LIFT[look], LIFT_OVER_EDGE)
      this.nodeElById.set(id, el)
      this.nodeElCache.push({
        id,
        el,
        dense,
        lift,
        lastZIndex: el.style.zIndex,
        lastVisible:
          el.style.visibility === 'visible'
            ? true
            : el.style.visibility === 'hidden'
              ? false
              : null,
      })
      if (el.hasAttribute(LAYER_HOVER_ATTR)) {
        this.hoveredCardId = id
        this.hoveredCardWidth = Math.min(
          520,
          Math.max(el.offsetWidth, (el.querySelector<HTMLElement>('span')?.scrollWidth ?? 0) + 32),
        )
      }
    }

    const labelEls = this.overlay.querySelectorAll<HTMLElement>(`[${LAYER_LABEL_ATTR}]`)
    this.labelElCache = []
    for (const el of labelEls) {
      this.labelElCache.push({
        el,
        id: el.getAttribute(LAYER_LABEL_ATTR) as LayerId,
        width: el.offsetWidth,
        height: el.offsetHeight,
      })
    }

    this.measureAnchorHeights()
  }

  /** 접기 버튼 · 말풍선을 붙인 카드 높이 (밀집 층은 확대하면 글자와 함께 카드도 커져서 글자 배율이 바뀔 때도 다시 잼) */
  private measureAnchorHeights() {
    this.collapseCardHeight = this.collapse
      ? (this.nodeElById.get(this.collapse.id)?.offsetHeight ?? 0)
      : 0
    this.tooltipCardHeight = this.tooltip
      ? (this.nodeElById.get(this.tooltip.id)?.offsetHeight ?? 0)
      : 0
  }

  /** 선 색 · 진하기 갱신 (고른 노드의 연결선은 층 판 위로 또렷하게, 나머지는 옅게) */
  private applyEdgeStyles() {
    const { line, path, page } = this.tokens
    const mix = (to: THREE.Color, alpha: number) => page.clone().lerp(to, alpha)
    // 빨간 연결선은 화면 색(sRGB) 기준으로 섞음 — 2D의 line-opacity와 같은 진하기로 보이게
    // (three.js 색은 선형 공간이라 그대로 섞으면 같은 비율이어도 훨씬 옅은 분홍이 됨)
    const mixOnScreen = (to: THREE.Color, alpha: number) => {
      const from = page.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace)
      const target = to.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace)
      return new THREE.Color().setRGB(
        from.r + (target.r - from.r) * alpha,
        from.g + (target.g - from.g) * alpha,
        from.b + (target.b - from.b) * alpha,
        THREE.SRGBColorSpace,
      )
    }
    const ghost = mix(line, ALPHA.dim * 0.35)
    const dim = mix(line, ALPHA.dim)
    const normal = mix(line, ALPHA.normal)
    const nearColor = mixOnScreen(this.tokens.near, ALPHA.near)
    const pathColor = mixOnScreen(path, ALPHA.path)
    const nearPathColor = mixOnScreen(path, ALPHA.nearPath)
    const layerById = this.focusedLayer
      ? new Map(this.nodes.map((n) => [n.id, layerOf(n.kind)]))
      : null
    const touchesFocused = (e: CanvasEdge) =>
      !layerById ||
      layerById.get(e.source) === this.focusedLayer ||
      layerById.get(e.target) === this.focusedLayer

    const isNear = (e: CanvasEdge) => e.look === 'near' && touchesFocused(e)
    const isNearPath = (e: CanvasEdge) => e.look === 'near-path' && touchesFocused(e)
    const isPath = (e: CanvasEdge) => e.look === 'path' && touchesFocused(e)

    this.batches.base.set(
      this.edges.filter((e) => !isNear(e) && !isNearPath(e) && !isPath(e)),
      (e) => (!touchesFocused(e) ? ghost : e.look === 'dim' ? dim : normal),
    )
    this.batches.path.set(this.edges.filter(isPath), () => pathColor)
    this.batches.near.set(this.edges.filter(isNear), () => nearColor)
    this.batches.nearPath.set(this.edges.filter(isNearPath), () => nearPathColor)
  }

  /** 특정 층만 집중 보기 (null이면 전체 2.5D로 복귀) */
  setFocusedLayer(layer: LayerId | null) {
    if (layer === this.focusedLayer) return
    this.finishIntro()
    this.focusedLayer = layer
    // 집중한 층은 잠깐 정렬된 자리로 모아 보여 주고, 나오면 옮겨 둔 자리로 돌려놓음
    this.focusPins.clear()
    this.notifyMoved()
    this.goal = this.withPins()
    // 집중한 층 이름표에 ×가 붙어 폭이 바뀌고, 흐려진 층 카드는 호버가 풀려서 다시 잼
    this.domDirty = true
    this.applyPlaneOpacities()
    this.applyEdgeStyles()
    this.updateEdges()
    if (layer === null) {
      this.fit([], true)
      return
    }
    this.fitFocusedLayer(layer, true)
  }

  /** 집중 보기 중인 층의 노드들을 정면 위 각도로 맞춤 */
  private fitFocusedLayer(layer: LayerId, animate = true) {
    this.userMoved = false
    const points = this.fitSamples(
      this.nodes.filter((node) => layerOf(node.kind) === layer).map((node) => node.id),
    )
    const box = new THREE.Box3()
    if (points.length > 0) {
      this.expandBySamples(box, points)
    } else {
      const y = LAYER_Y[layer]
      box.set(
        new THREE.Vector3(-this.half.x + PLANE_GROW.x, y, -this.half.z + PLANE_GROW.z),
        new THREE.Vector3(this.half.x - PLANE_GROW.x, y, this.half.z - PLANE_GROW.z),
      )
    }
    const framed = this.framing(points, box, LAYER_VIEW.theta, LAYER_VIEW.phi, false)
    this.moveCamera(
      {
        target: this.centerOnPlate(layer, framed.target, framed.radius, points),
        radius: framed.radius,
        theta: LAYER_VIEW.theta,
        phi: LAYER_VIEW.phi,
      },
      animate,
    )
  }

  /**
   * 한 층 보기에서 화면에 비친 판 위 · 아래 끝이 쓸 수 있는 칸 가운데에 오게 카메라를 위아래로만 옮김.
   * 노드만 보고 맞추면 판이 노드보다 넓고 원근으로 가까운 쪽(아래) 모서리가 커 보여서 판이 아래로 쏠림.
   * 그렇게 옮겨 노드가 칸 밖으로 나가면 노드가 보이는 만큼만 옮김 (배율은 그대로)
   */
  private centerOnPlate(
    layer: LayerId,
    target: THREE.Vector3,
    radius: number,
    samples: FitSample[],
  ) {
    const h = this.host.clientHeight
    if (h <= 0) return target
    const { theta, phi } = LAYER_VIEW
    const toCamera = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta),
    )
    const right = new THREE.Vector3(0, 1, 0).cross(toCamera).normalize()
    const up = toCamera.clone().cross(right)
    const tanV = Math.tan((FOV * Math.PI) / 360)
    // 화면 세로 위치 (-1 아래 ~ 1 위)
    // 카메라 평면 근처 · 뒤의 점은 투영이 뒤집히므로 NaN (아래에서 보고 옮기기를 멈춤)
    const screenY = (point: THREE.Vector3, at: THREE.Vector3) => {
      const v = point.clone().sub(at.clone().addScaledVector(toCamera, radius))
      const depth = -v.dot(toCamera)
      return depth <= 1 ? Number.NaN : v.dot(up) / (depth * tanV)
    }
    const top = 1 - (2 * this.insets.top) / h
    const bottom = -1 + (2 * this.insets.bottom) / h
    // 창이 낮아 위아래 여백이 맞닿으면 옮길 칸이 없음
    if (top <= bottom) return target
    const plateY = LAYER_Y[layer] - 1
    const corners = [-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) => new THREE.Vector3(sx * this.half.x, plateY, sz * this.half.z)),
    )
    // framing과 같은 카드 위아래 · 앞뒤 여유까지 (카드 끝이 여백 경계에 걸리지 않게)
    const nodes = samples.flatMap((p) =>
      [-FIT_PAD.y, FIT_PAD.y].flatMap((dy) => [
        new THREE.Vector3(p.x, p.y + dy, p.z - FIT_PAD.z),
        new THREE.Vector3(p.x, p.y + dy, p.z + FIT_PAD.z),
      ]),
    )
    const at = target.clone()
    // 원근이라 한 번에 딱 맞지 않아서 몇 번 다듬음
    for (let i = 0; i < 4; i++) {
      const plate = corners.map((c) => screenY(c, at))
      // 판 모서리가 카메라 뒤로 넘어가면(노드가 적어 가까이 맞춘 층) 지금 자리에서 멈춤
      if (plate.some((y) => !Number.isFinite(y))) break
      // 화면 위 내용이 내려가야 할 양 (+면 내림)
      let shift = (Math.max(...plate) + Math.min(...plate)) / 2 - (top + bottom) / 2
      if (nodes.length > 0) {
        const ys = nodes.map((n) => screenY(n, at))
        if (ys.some((y) => !Number.isFinite(y))) break
        const highest = Math.max(...ys) - shift
        const lowest = Math.min(...ys) - shift
        if (highest > top) shift += highest - top
        else if (lowest < bottom) shift -= bottom - lowest
      }
      if (!Number.isFinite(shift) || Math.abs(shift) < 1e-3) break
      at.addScaledVector(up, shift * radius * tanV)
    }
    return at
  }

  private applyPlaneOpacities() {
    for (const [id, { fill, border }] of this.planeMaterials) {
      if (this.focusedLayer === null) {
        fill.opacity = 0.62
        border.opacity = 0.9
      } else if (this.focusedLayer === id) {
        fill.opacity = 0.78
        border.opacity = 1
      } else {
        fill.opacity = 0.08
        border.opacity = 0.14
      }
    }
  }

  /** 화면 맞춤 — ids가 있으면 그 노드들, 없으면 전체 (층 집중 보기 중이면 그 층 기준 유지) */
  fit(ids: string[] = [], animate = true) {
    this.userMoved = false
    this.lastFitIds = ids
    if (this.focusedLayer !== null) {
      this.fitFocusedLayer(this.focusedLayer, animate)
      return
    }
    const points = this.fitSamples(ids.length > 0 ? ids : [...this.goal.keys()])
    const whole = points.length === 0 || ids.length === 0
    const ys = (this.filled.length > 0 ? this.filled : LAYERS.map(({ id }) => id)).map(
      (id) => LAYER_Y[id],
    )
    const box = new THREE.Box3()
    if (points.length > 0) {
      this.expandBySamples(box, points)
    } else {
      box.set(
        new THREE.Vector3(
          -this.half.x + PLANE_GROW.x,
          Math.min(...ys),
          -this.half.z + PLANE_GROW.z,
        ),
        new THREE.Vector3(this.half.x - PLANE_GROW.x, Math.max(...ys), this.half.z - PLANE_GROW.z),
      )
    }
    // 입장 도중이면 지금 각도 말고 끝날 때 각도 기준으로
    const settled = this.intro?.goal ?? this.view
    const theta = whole ? VIEW.theta : (settled?.theta ?? this.theta)
    const phi = whole ? VIEW.phi : (settled?.phi ?? this.phi)
    const framed = this.framing(points, box, theta, phi, whole)
    this.moveCamera({ ...framed, theta, phi }, animate)
  }

  /** 맞출 노드 자리 + 좌우 여유 (그려지는 카드 폭의 절반, 적어도 FIT_PAD.x) */
  private fitSamples(ids: string[]): FitSample[] {
    const halfXById = new Map(
      this.nodes.map((node) => [
        node.id,
        Math.max(FIT_PAD.x, drawnWidth(node, this.denseById.get(node.id) ?? false) / 2),
      ]),
    )
    return ids.flatMap((id) => {
      const p = this.goal.get(id)
      return p ? [{ ...p, halfX: halfXById.get(id) ?? FIT_PAD.x }] : []
    })
  }

  private expandBySamples(box: THREE.Box3, samples: FitSample[]) {
    for (const p of samples) {
      box.expandByPoint(new THREE.Vector3(p.x - p.halfX, p.y, p.z - FIT_PAD.z))
      box.expandByPoint(new THREE.Vector3(p.x + p.halfX, p.y, p.z + FIT_PAD.z))
    }
  }

  /**
   * 실제 노드 좌표들(없으면 상자 꼭짓점 8개)이 화면 안에 들어오는 가장 가까운 거리
   * 위층은 좁고 아래층은 넓은 구조에서 허공 모서리 때문에 카메라가 과하게 뒤로 물러나지 않게 노드 단위로 잼
   */
  private framing(
    samples: FitSample[],
    box: THREE.Box3,
    theta: number,
    phi: number,
    whole: boolean,
  ) {
    const { clientWidth: w, clientHeight: h } = this.host
    const extraLeft = this.focusedLayer !== null ? FOCUS_RAIL_ROOM : whole ? LABEL_ROOM : 0
    const inset = { ...this.insets, left: this.insets.left + extraLeft }
    const usableW = Math.max(w - inset.left - inset.right, w * 0.4)
    const usableH = Math.max(h - inset.top - inset.bottom, h * 0.4)
    const tanV = Math.tan((FOV * Math.PI) / 360)
    const tanH = tanV * (w / Math.max(h, 1))
    // 카메라 축 (z: 대상 → 카메라)
    const z = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta),
    )
    const x = new THREE.Vector3(0, 1, 0).cross(z).normalize()
    const y = z.clone().cross(x)
    const center = box.getCenter(new THREE.Vector3())
    let radius = whole ? MIN_RADIUS : FOCUS_MIN_RADIUS
    const measure = (px: number, py: number, pz: number) => {
      const d = new THREE.Vector3(px, py, pz).sub(center)
      const cx = Math.abs(d.dot(x))
      const cy = Math.abs(d.dot(y))
      const cz = d.dot(z)
      radius = Math.max(radius, cz + cx / (tanH * (usableW / w)), cz + cy / (tanV * (usableH / h)))
    }
    if (samples.length > 0) {
      for (const p of samples) {
        for (const py of [p.y - FIT_PAD.y, p.y + FIT_PAD.y]) {
          measure(p.x - p.halfX, py, p.z - FIT_PAD.z)
          measure(p.x + p.halfX, py, p.z - FIT_PAD.z)
          measure(p.x - p.halfX, py, p.z + FIT_PAD.z)
          measure(p.x + p.halfX, py, p.z + FIT_PAD.z)
        }
      }
    } else {
      for (const sx of [box.min.x, box.max.x])
        for (const sy of [box.min.y, box.max.y])
          for (const sz of [box.min.z, box.max.z]) measure(sx, sy, sz)
    }
    radius = Math.min(radius, MAX_RADIUS)
    // 쓸 수 있는 칸의 가운데로 옮김 (위가 더 막혔으면 내용을 아래로)
    const shiftY = ((inset.top - inset.bottom) / 2 / h) * 2 * radius * tanV
    const shiftX = ((inset.left - inset.right) / 2 / w) * 2 * radius * tanH
    const target = center.addScaledVector(y, shiftY).addScaledVector(x, -shiftX)
    return { target, radius }
  }

  /**
   * 배치 자리에 끌어 옮긴 자리를 덮음 (사라진 노드의 자리는 버림)
   * 층 집중 보기 중이면 그 층은 정렬된 배치 자리로 (집중 보기에서 옮긴 것만 덮음) — 다른 층은 옮겨 둔 그대로
   */
  private withPins() {
    const goal = new Map(this.laidOut)
    const cover = (pins: Map<string, { x: number; z: number }>, skipFocused: boolean) => {
      for (const [id, pin] of pins) {
        const p = goal.get(id)
        if (!p) pins.delete(id)
        else if (!skipFocused || this.layerById.get(id) !== this.focusedLayer)
          goal.set(id, { ...p, x: pin.x, z: pin.z })
      }
    }
    cover(this.pinned, this.focusedLayer !== null)
    cover(this.focusPins, false)
    return goal
  }

  /** 정렬 — 끌어 옮긴 자리를 버리고 배치대로 돌린 뒤 전체를 맞춤 ('처음으로'도 같음: 배치는 매번 같아서 처음 자리로 돌아옴) */
  tidy() {
    this.finishIntro()
    this.pinned.clear()
    this.focusPins.clear()
    this.notifyMoved()
    this.goal = this.withPins()
    this.resetView()
  }

  /** 끌어 옮긴 자리가 있는지 알림 (바뀔 때만) */
  private movedNotified = false
  private notifyMoved() {
    const moved = this.pinned.size > 0 || this.focusPins.size > 0
    if (moved === this.movedNotified) return
    this.movedNotified = moved
    this.handlers.onMovedChange?.(moved)
  }

  /** 처음 보는 각도로 돌리고 전체를 맞춤 (층 집중 보기도 함께 해제) */
  resetView() {
    this.finishIntro()
    if (this.focusedLayer !== null) {
      this.focusedLayer = null
      this.focusPins.clear()
      this.notifyMoved()
      this.goal = this.withPins()
      this.applyPlaneOpacities()
      this.applyEdgeStyles()
      this.updateEdges()
    }
    this.fit([], true)
  }

  /**
   * 배율을 바꿈 — 1이면 보고 있는 곳(target)에서 월드 1 = 화면 1px (100%).
   * 2D와 같은 기준이라 층 위 카드가 이름표 어림 폭 그대로 보이는 거리
   */
  zoomTo(level: number) {
    this.finishIntro()
    const base = this.view ?? {
      target: this.target,
      theta: this.theta,
      phi: this.phi,
      radius: this.radius,
    }
    const radius = this.host.clientHeight / (2 * level * Math.tan((FOV * Math.PI) / 360))
    this.moveCamera(
      {
        target: base.target.clone(),
        theta: base.theta,
        phi: base.phi,
        radius: THREE.MathUtils.clamp(radius, MIN_RADIUS, MAX_RADIUS),
      },
      true,
    )
  }

  /** 배율(%)이 바뀔 때마다 부름 — 해제 함수를 돌려줌 */
  onZoom(listener: (percent: number) => void) {
    this.zoomListener = listener
    this.lastZoomPercent = -1
    this.invalidate()
    return () => {
      if (this.zoomListener === listener) this.zoomListener = null
    }
  }

  /** 말풍선을 붙일 노드 (없으면 숨김) — 매 그림마다 그 노드 위로 옮김 */
  attachTooltip(el: HTMLElement | null, id: string | null) {
    this.tooltip = el && id ? { el, id } : null
    this.domDirty = true
    this.invalidate()
  }

  /** 접기 버튼을 붙일 노드 (없으면 숨김) — 매 그림마다 그 카드 아래 중앙으로 옮김 */
  attachCollapse(el: HTMLElement | null, id: string | null) {
    this.collapse = el && id ? { el, id } : null
    this.domDirty = true
    this.invalidate()
  }

  resize() {
    const w = this.host.clientWidth || 1
    const h = this.host.clientHeight || 1
    this.renderer.setSize(w, h)
    this.topRenderer.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    for (const batch of Object.values(this.batches)) batch.material.resolution.set(w, h)
    this.domDirty = true
    this.invalidate()
  }

  destroy() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.host.removeEventListener('pointerdown', this.onPointerDown)
    this.overlay.removeEventListener('pointerdown', this.onNodePointerDown)
    this.overlay.removeEventListener('click', this.onOverlayClick, true)
    window.removeEventListener('pointermove', this.onPointerMove)
    window.removeEventListener('pointerup', this.onPointerUp)
    this.host.removeEventListener('wheel', this.onWheel)
    this.overlay.removeEventListener('wheel', this.onWheel)
    this.host.removeEventListener('contextmenu', this.onContextMenu)
    this.overlay.removeEventListener('contextmenu', this.onContextMenu)
    for (const batch of Object.values(this.batches)) batch.dispose()
    this.disposePlanes()
    this.renderer.dispose()
    this.renderer.domElement.remove()
    this.topRenderer.dispose()
    this.topRenderer.domElement.remove()
  }

  private moveCamera(
    next: { target: THREE.Vector3; theta: number; phi: number; radius: number },
    animate: boolean,
  ) {
    // 입장 도중 맞춤(질의 · 노드 누르기)이 들어오면 끝나는 자리만 바꿈
    if (this.intro) {
      const goal = { ...next, target: next.target.clone() }
      const cam = introCamera(this.intro.raw)
      if (cam >= LATE_FIT_CAM) {
        this.intro.fitAfter = goal
        this.invalidate()
        return
      }
      // 지금 카메라 자리에서 새 목표로 이어 가게 (한 프레임에 튀지 않게)
      // 첫 프레임 전이면 지금 자리는 전체 맞춤 기준 시작 자세 — 고른 노드로 맞춰도 판 전체가 보이는 데서 출발
      this.intro.from = {
        pose: {
          target: this.target.clone(),
          theta: this.theta,
          phi: this.phi,
          radius: this.radius,
        },
        cam,
      }
      this.intro.goal = goal
      this.invalidate()
      return
    }
    if (animate) {
      // 여러 바퀴 돌린 뒤 초기화해도 가장 가까운 방향으로만 돌아오게
      const deltaTheta = Math.atan2(
        Math.sin(next.theta - this.theta),
        Math.cos(next.theta - this.theta),
      )
      this.view = { ...next, theta: this.theta + deltaTheta }
    } else {
      this.view = null
      this.target.copy(next.target)
      this.theta = next.theta
      this.phi = next.phi
      this.radius = next.radius
    }
    this.invalidate()
  }

  private disposePlanes() {
    this.planeMaterials.clear()
    this.planeMeshes.clear()
    for (const child of [...this.planes.children]) {
      this.planes.remove(child)
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        child.geometry.dispose()
        ;(child.material as THREE.Material).dispose()
      }
    }
  }

  /** 층마다 옅은 판 + 테두리 (층 색은 그 층 노드 종류의 옅은 색) */
  private buildPlanes() {
    this.disposePlanes()
    const geometry = new THREE.PlaneGeometry(this.half.x * 2, this.half.z * 2)
    for (const id of this.filled) {
      const fillMaterial = new THREE.MeshBasicMaterial({
        color: this.tokens.plane[id],
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
      const fill = new THREE.Mesh(geometry.clone(), fillMaterial)
      fill.rotation.x = -Math.PI / 2
      fill.position.y = LAYER_Y[id] - 1
      fill.renderOrder = -1
      this.planes.add(fill)
      const borderMaterial = new THREE.LineBasicMaterial({
        color: this.tokens.border,
        transparent: true,
        opacity: 0.9,
      })
      const border = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), borderMaterial)
      border.rotation.x = -Math.PI / 2
      border.position.y = LAYER_Y[id] - 1
      this.planes.add(border)
      this.planeMaterials.set(id, { fill: fillMaterial, border: borderMaterial })
      this.planeMeshes.set(id, { fill, border })
    }
    this.applyPlaneOpacities()
    geometry.dispose()
  }

  private updateEdges(progress = 1) {
    const at = (id: string) => this.current.get(id)
    for (const batch of Object.values(this.batches)) batch.update(at, progress)
  }

  private onPointerDown = (event: PointerEvent) => {
    if (event.button > 2) return
    this.finishIntro()
    const mode = event.button === 0 && !event.shiftKey ? 'rotate' : 'pan'
    this.drag = { x: event.clientX, y: event.clientY, moved: 0, id: event.pointerId, mode }
    this.view = null
    this.userMoved = true
  }

  private onNodePointerDown = (event: PointerEvent) => {
    // 카드 밖에서 놓아 click이 안 왔으면 남은 표시를 지움
    this.swallowClick = false
    const el = (event.target as HTMLElement).closest<HTMLElement>(`[${LAYER_NODE_ATTR}]`)
    const id = el?.getAttribute(LAYER_NODE_ATTR)
    if (!el || !id || !this.current.has(id)) return
    const interrupted = this.intro !== null
    if (this.intro) {
      // 입장 중에 눌렀으면 카드가 최종 자리로 옮겨 가도 뗄 때 click이 이 카드로 오게 포인터를 잡아 둠
      if (event.button === 0) el.setPointerCapture(event.pointerId)
      this.finishIntro()
      // 끌기 시작점을 최종 카메라 기준으로 재야 첫 이동에서 카드가 튀지 않음
      this.updateCamera()
    }
    // 카드 위에서도 오른쪽 · 가운데 · Shift+왼쪽 끌기는 화면 이동으로 처리
    if (event.button === 1 || event.button === 2 || (event.button === 0 && event.shiftKey)) {
      this.onPointerDown(event)
      return
    }
    if (event.button !== 0) return
    const point = this.current.get(id)!
    const start = this.hitLayer(event.clientX, event.clientY, point.y)
    // 입장을 끊고 잡았으면 카드가 이미 최종 자리로 옮겨 가서, 끌기 시작부터 카드 가운데를 포인터에 맞춤
    const grab = interrupted
      ? { x: 0, z: 0 }
      : start
        ? { x: point.x - start.x, z: point.z - start.z }
        : null
    this.nodeDrag = {
      id,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: 0,
      grab,
    }
    this.view = null
  }

  private onOverlayClick = (event: MouseEvent) => {
    if (!this.swallowClick) return
    this.swallowClick = false
    // 접기 버튼 등 카드 바깥 버튼 클릭은 드래그 잔여 플래그로 삼키지 않음
    if ((event.target as HTMLElement).closest(`[${LAYER_NODE_ATTR}]`)) {
      event.stopPropagation()
    }
  }

  /** 화면 점(px)이 높이 y인 층 판에 닿는 곳 (판과 나란히 볼 때는 없음) */
  private hitLayer(clientX: number, clientY: number, y: number) {
    const rect = this.host.getBoundingClientRect()
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1,
      -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1,
    )
    this.raycaster.setFromCamera(ndc, this.camera)
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y)
    return this.raycaster.ray.intersectPlane(plane, new THREE.Vector3())
  }

  /** 카드를 끈 대로 제 층 판 위에서 옮김 (판 밖으로는 안 나감) */
  private moveNode(event: PointerEvent) {
    const drag = this.nodeDrag!
    drag.moved += Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y)
    drag.x = event.clientX
    drag.y = event.clientY
    if (drag.moved < TAP_SLOP) return
    const p = this.current.get(drag.id)
    if (!p) return
    const hit = this.hitLayer(event.clientX, event.clientY, p.y)
    if (!hit) return
    drag.grab ??= { x: p.x - hit.x, z: p.z - hit.z }
    const x = THREE.MathUtils.clamp(hit.x + drag.grab.x, -this.half.x, this.half.x)
    const z = THREE.MathUtils.clamp(hit.z + drag.grab.z, -this.half.z, this.half.z)
    // 층 집중 보기 중에 옮긴 자리는 그 보기 동안만
    const pins = this.focusedLayer !== null ? this.focusPins : this.pinned
    pins.set(drag.id, { x, z })
    this.notifyMoved()
    p.x = x
    p.z = z
    const g = this.goal.get(drag.id)
    if (g) this.goal.set(drag.id, { ...g, x, z })
    this.overlay.style.cursor = 'grabbing'
    this.updateEdges()
    this.invalidate()
  }

  /** 오른쪽 끌기로 옮길 때 메뉴가 뜨지 않게 */
  private onContextMenu = (event: MouseEvent) => event.preventDefault()

  /** 카드 배율 — 밀집 층은 격자 슬롯에 맞춰 겹침을 막고, 여유 있는 층은 읽히는 정상 크기 유지 */
  private chipScale(depth: number, cameraDepth: number, dense: boolean, hovered = false) {
    const h = Math.max(this.host.clientHeight, 1)
    const pxPerWorld = h / (2 * Math.max(cameraDepth, 1) * Math.tan((FOV * Math.PI) / 360))
    const depthFactor = this.focusedLayer ? 0.96 + depth * 0.06 : 0.88 + depth * 0.18
    if (!dense) {
      // 배치가 자리를 잡는 배율(DRAWN_SCALE)과 같은 값을 써서 둘이 어긋나지 않게
      const sparseScale = THREE.MathUtils.clamp(
        pxPerWorld * DRAWN_SCALE.sparse,
        SPARSE_MIN_SCALE,
        ZOOM_SCALE.max,
      )
      const base = sparseScale * depthFactor
      return hovered ? Math.max(base, 1) : base
    }
    const fitScale = THREE.MathUtils.clamp(pxPerWorld * 1.24, ZOOM_SCALE.min, ZOOM_SCALE.max)
    const base = fitScale * depthFactor
    // 밀집 층의 집중 보기 · 비호버 카드는 격자 슬롯 여유(DRAWN_SCALE.dense) 안으로 맞추되 최소 가독 크기 유지
    if (this.focusedLayer || !hovered) {
      return Math.max(ZOOM_SCALE.min, Math.min(base, pxPerWorld * DRAWN_SCALE.dense))
    }
    return Math.max(base, 0.98)
  }

  /** 화면에서 dx · dy(px)만큼 끈 대로 보는 곳을 옮김 (보는 곳 거리에서 1px이 월드 몇인지로 환산) */
  private pan(dx: number, dy: number) {
    const perPixel =
      (2 * this.radius * Math.tan((FOV * Math.PI) / 360)) / Math.max(this.host.clientHeight, 1)
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0)
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1)
    this.target.addScaledVector(right, -dx * perPixel).addScaledVector(up, dy * perPixel)
  }

  private onPointerMove = (event: PointerEvent) => {
    if (this.nodeDrag?.pointerId === event.pointerId) {
      this.moveNode(event)
      return
    }
    const drag = this.drag
    if (!drag || drag.id !== event.pointerId) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    drag.x = event.clientX
    drag.y = event.clientY
    drag.moved += Math.abs(dx) + Math.abs(dy)
    if (drag.mode === 'pan') {
      this.pan(dx, dy)
      this.host.style.cursor = 'move'
    } else {
      // 끄는 쪽으로 판이 돌게 (오른쪽으로 끌면 판도 오른쪽으로)
      this.theta += dx * 0.005
      this.phi = THREE.MathUtils.clamp(this.phi - dy * 0.005, PHI_RANGE.min, PHI_RANGE.max)
      this.host.style.cursor = 'grabbing'
    }
    this.invalidate()
  }

  private onPointerUp = (event: PointerEvent) => {
    const nodeDrag = this.nodeDrag
    if (nodeDrag?.pointerId === event.pointerId) {
      this.nodeDrag = null
      this.overlay.style.cursor = ''
      // 끌었으면 뒤따르는 click은 누르기(펼치기)가 아님
      this.swallowClick = nodeDrag.moved >= TAP_SLOP
      return
    }
    const drag = this.drag
    if (!drag || drag.id !== event.pointerId) return
    this.drag = null
    this.host.style.cursor = ''
    if (drag.mode === 'pan') {
      if (drag.moved >= TAP_SLOP) this.swallowClick = event.button === 0
      return
    }
    if (drag.moved < TAP_SLOP && event.button === 0) this.handlers.onBackgroundTap()
  }

  private onWheel = (event: WheelEvent) => {
    event.preventDefault()
    this.finishIntro()
    this.view = null
    this.userMoved = true
    this.radius = THREE.MathUtils.clamp(
      this.radius * Math.exp(event.deltaY * 0.0012),
      MIN_RADIUS,
      MAX_RADIUS,
    )
    this.invalidate()
  }

  private scheduleFrame() {
    if (!this.frame) this.frame = requestAnimationFrame(this.loop)
  }

  private invalidate() {
    this.dirty = true
    this.scheduleFrame()
  }

  /** 카메라 · 노드를 목표로 조금씩 옮기고, 움직임이 있을 때만 다음 프레임을 예약 */
  private loop = () => {
    this.frame = 0
    let cameraMoving = false
    let nodesMoving = false

    if (this.intro) {
      const raw = Math.min(1, (performance.now() - this.intro.start) / INTRO_DURATION_MS)
      if (raw >= 1) this.finishIntro(true)
      else this.applyIntro(raw)
    }

    if (this.view) {
      const v = this.view
      this.target.lerp(v.target, 0.14)
      this.theta += (v.theta - this.theta) * 0.14
      this.phi += (v.phi - this.phi) * 0.14
      this.radius += (v.radius - this.radius) * 0.14
      cameraMoving = true
      if (
        this.target.distanceTo(v.target) < SETTLE &&
        Math.abs(v.radius - this.radius) < 0.5 &&
        Math.abs(v.theta - this.theta) < 0.001 &&
        Math.abs(v.phi - this.phi) < 0.001
      ) {
        this.view = null
        this.target.copy(v.target)
        this.theta = v.theta
        this.phi = v.phi
        this.radius = v.radius
      }
    }

    for (const [id, p] of this.intro ? [] : this.current) {
      const g = this.goal.get(id)
      if (!g) continue
      const dx = g.x - p.x
      const dy = g.y - p.y
      const dz = g.z - p.z
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) < SETTLE) continue
      p.x += dx * 0.16
      p.y += dy * 0.16
      p.z += dz * 0.16
      nodesMoving = true
    }
    if (nodesMoving) this.updateEdges()
    if (!cameraMoving && !nodesMoving && !this.dirty) return
    this.dirty = false

    this.updateCamera()
    this.renderer.render(this.scene, this.camera)
    this.topRenderer.render(this.topScene, this.camera)
    this.placeOverlay()
    if (this.view || nodesMoving || this.intro) this.scheduleFrame()
  }

  /** 카메라를 지금 target · theta · phi · radius 자리로 옮김 */
  private updateCamera() {
    this.camera.position.set(
      this.target.x + this.radius * Math.sin(this.phi) * Math.cos(this.theta),
      this.target.y + this.radius * Math.cos(this.phi),
      this.target.z + this.radius * Math.sin(this.phi) * Math.sin(this.theta),
    )
    this.camera.lookAt(this.target)
    this.camera.updateMatrixWorld()
  }

  /** 카드 · 층 이름표 · 말풍선을 화면 좌표로 옮김 (가까운 것은 크고 또렷하게) */
  private placeOverlay() {
    if (this.domDirty) this.refreshDomCache()
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    const v = this.tmpV
    const viewPos = this.tmpViewPos
    const near = this.radius - this.half.x
    const far = this.radius + this.half.x
    const invSpan = 1 / Math.max(far - near, 1)
    const project = (p: Point3) => {
      v.set(p.x, p.y, p.z)
      const dist = this.camera.position.distanceTo(v)
      viewPos.copy(v).applyMatrix4(this.camera.matrixWorldInverse)
      const cameraDepth = Math.max(-viewPos.z, 1)
      v.project(this.camera)
      const depth = THREE.MathUtils.clamp((far - dist) * invSpan, 0, 1)
      return {
        x: (v.x * 0.5 + 0.5) * w,
        y: (-v.y * 0.5 + 0.5) * h,
        behind: v.z > 1,
        depth,
        cameraDepth,
      }
    }

    // 글자 보정 배율은 현재 줌(radius) 기준으로 0.1 단위 반올림해 부모 overlay 한 곳에만 반영
    // (회전 · 호버 중에는 값이 안 바뀌므로 100개 카드의 텍스트 리플로우가 전혀 발생하지 않음)
    const centerPxPerWorld = h / (2 * Math.max(this.radius, 1) * Math.tan((FOV * Math.PI) / 360))
    const zoomPercent = Math.round(centerPxPerWorld * 100)
    if (this.zoomListener && zoomPercent !== this.lastZoomPercent) {
      this.lastZoomPercent = zoomPercent
      this.zoomListener(zoomPercent)
    }
    const approxScale = THREE.MathUtils.clamp(centerPxPerWorld * 1.12, ZOOM_SCALE.min, 1)
    const nextTextScale = (
      Math.round(Math.min(1.45, Math.max(1, 1 / approxScale)) * 10) / 10
    ).toFixed(1)

    if (nextTextScale !== this.lastTextScale) {
      this.lastTextScale = nextTextScale
      this.overlay.style.setProperty('--layer-text-scale', nextTextScale)
      this.measureAnchorHeights()
    }

    // 접기 버튼을 붙인 카드가 호버로 넓어져 화면 안쪽으로 밀려 그려지면 버튼도 그 가운데로
    let collapseX: number | null = null
    // 카드는 제자리에만 둠 (겹쳐도 비켜 놓지 않음 — 선 끝과 카드가 어긋나지 않게, 돌려서 풀어 보게)
    const stacking: {
      entry: LayeredScene['nodeElCache'][number]
      depthKey: number
      x: number
      lift: number
    }[] = []
    for (let i = 0; i < this.nodeElCache.length; i++) {
      const entry = this.nodeElCache[i]!
      const p = this.current.get(entry.id)
      if (!p) continue
      const layer = this.intro ? this.layerById.get(entry.id) : undefined
      const introAlpha = this.intro ? ((layer && this.introNodeAlpha.get(layer)) ?? 1) : 1
      const s = project(p)
      // 입장 중 아직 안 보이는 카드는 숨겨서 빈 곳을 눌렀을 때 카드가 눌리지 않게
      if (s.behind || introAlpha < 0.01) {
        if (entry.lastVisible !== false) {
          entry.lastVisible = false
          entry.el.style.visibility = 'hidden'
        }
        continue
      }
      const isHovered = entry.id === this.hoveredCardId
      const scale = this.chipScale(s.depth, s.cameraDepth, entry.dense, isHovered)
      // 호버로 넓어질 최종 폭(scrollWidth 기준)과 내부 확대(CHIP_HOVER_SCALE)까지 포함해 캔버스 좌우 밖으로 잘리지 않게 보정
      const halfW = isHovered ? (this.hoveredCardWidth * scale * CHIP_HOVER_SCALE) / 2 : 0
      const drawX =
        isHovered && w > halfW * 2 + 24
          ? THREE.MathUtils.clamp(s.x, halfW + 12, w - halfW - 12)
          : s.x
      if (this.collapse && entry.id === this.collapse.id) collapseX = drawX
      if (entry.lastVisible !== true) {
        entry.lastVisible = true
        entry.el.style.visibility = 'visible'
      }
      entry.el.style.transform = `translate3d(${drawX.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`
      if (this.intro) entry.el.style.opacity = introAlpha.toFixed(2)
      const lift = isHovered && entry.lift < 2400 ? 2400 : entry.lift
      stacking.push({ entry, depthKey: Math.round(s.cameraDepth / DEPTH_BUCKET), x: drawX, lift })
    }

    // 겹침 순서: 보는 방향 깊이가 먼 카드부터(앞줄이 위) → 같은 깊이 묶음 안에서는 화면 왼쪽부터(오른쪽 카드가 위).
    // 직선 거리로 정하면 가운데 카드가 늘 위라 오른쪽 절반은 이름 앞부분이 가려짐. 순위라서 줄 간격 · 카드 간격과 상관없이 정확함.
    // 순위는 0~999 안이라 LIFT(강조 · 선 캔버스) 순서는 그대로
    stacking.sort((a, b) => b.depthKey - a.depthKey || a.x - b.x)
    const maxRank = Math.max(stacking.length - 1, 1)
    for (let i = 0; i < stacking.length; i++) {
      const { entry, lift } = stacking[i]!
      const rank = stacking.length <= 1000 ? i : Math.round((i / maxRank) * 999)
      const nextZ = String(rank + lift)
      if (entry.lastZIndex !== nextZ) {
        entry.lastZIndex = nextZ
        entry.el.style.zIndex = nextZ
      }
    }

    // 층 이름표 — 판 왼쪽 앞 모서리를 따라가되, 전체 맞춤 · 확대 시에도 항상 사용 가능 영역 안에 보이게 제한
    const placedLabels: {
      el: HTMLElement
      x: number
      y: number
      width: number
      height: number
      minY: number
      maxY: number
    }[] = []
    for (let idx = 0; idx < this.labelElCache.length; idx++) {
      const { el, id, width, height } = this.labelElCache[idx]!
      // 입장 도중에는 갈라지는 판 높이 · 크기를 따라가고 판과 함께 나타남
      const layerY = this.introLayerY.get(id) ?? LAYER_Y[id]
      const mesh = this.intro ? this.planeMeshes.get(id) : undefined
      const grow = mesh?.fill.scale.x ?? 1
      if (this.intro) {
        const alpha = this.introLabelAlpha.get(id) ?? 1
        // 아직 안 보이는 이름표는 숨기고 겹침 보정에서도 빼서 먼저 나온 이름표를 밀지 않게
        if (alpha < 0.01) {
          el.style.visibility = 'hidden'
          continue
        }
        el.style.opacity = alpha.toFixed(2)
      }
      const corners = [-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) =>
          project({ x: sx * this.half.x * grow, y: layerY, z: sz * this.half.z * grow }),
        ),
      )
      const left =
        corners.filter((c) => !c.behind).sort((a, b) => a.x - b.x)[0] ??
        project({ x: 0, y: layerY, z: 0 })
      const minX = Math.max(width + 16, this.insets.left + width + 12)
      const maxX = Math.max(minX, w - this.insets.right - 16)
      const minY = this.insets.top + height / 2 + 4
      const maxY = Math.max(minY, h - this.insets.bottom - height / 2 - 4)
      const x = left.behind ? minX : THREE.MathUtils.clamp(left.x, minX, maxX)
      const y = THREE.MathUtils.clamp(left.y, minY, maxY)
      placedLabels.push({ el, x, y, width, height, minY, maxY })
    }
    const overlapsX = (a: (typeof placedLabels)[number], b: (typeof placedLabels)[number]) =>
      a.x - a.width < b.x && b.x - b.width < a.x
    // 위에서 아래로 겹침 해소
    for (let i = 0; i < placedLabels.length; i++) {
      const cur = placedLabels[i]!
      for (let round = 0; round < placedLabels.length; round++) {
        let pushed = false
        for (let j = 0; j < i; j++) {
          const prev = placedLabels[j]!
          if (
            overlapsX(cur, prev) &&
            cur.y - cur.height / 2 < prev.y + prev.height / 2 + 4 &&
            prev.y - prev.height / 2 < cur.y + cur.height / 2 + 4
          ) {
            cur.y = prev.y + prev.height / 2 + 4 + cur.height / 2
            pushed = true
          }
        }
        if (!pushed) break
      }
    }
    // 아래 경계를 넘긴 묶음은 위로 끌어올려 모든 층 버튼이 화면 안에 들어오게 유지
    for (let i = placedLabels.length - 1; i >= 0; i--) {
      const cur = placedLabels[i]!
      if (cur.y > cur.maxY) cur.y = cur.maxY
      for (let j = i - 1; j >= 0; j--) {
        const prev = placedLabels[j]!
        if (
          overlapsX(cur, prev) &&
          prev.y + prev.height / 2 + 4 > cur.y - cur.height / 2 &&
          cur.y + cur.height / 2 + 4 > prev.y - prev.height / 2
        ) {
          prev.y = Math.max(prev.minY, cur.y - cur.height / 2 - 4 - prev.height / 2)
        }
      }
    }
    for (const item of placedLabels) {
      item.el.style.visibility = 'visible'
      item.el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-100%, -50%)`
    }

    if (this.collapse) {
      const p = this.current.get(this.collapse.id)
      // 붙은 카드가 아직 안 보이면(입장 중) 같이 숨김
      if (p && this.nodeElById.get(this.collapse.id)?.style.visibility === 'visible') {
        const s = project(p)
        const scale = this.chipScale(
          s.depth,
          s.cameraDepth,
          this.denseById.get(this.collapse.id) ?? false,
          this.collapse.id === this.hoveredCardId,
        )
        // 호버 중이면 카드 안쪽 확대(CHIP_HOVER_SCALE)만큼 아래로 더 내려서 넓어진 카드와 겹치지 않게
        const hoverScale = this.collapse.id === this.hoveredCardId ? CHIP_HOVER_SCALE : 1
        const top = s.y + (this.collapseCardHeight * scale * hoverScale) / 2 + 8
        const x = collapseX ?? s.x
        this.collapse.el.style.visibility = s.behind ? 'hidden' : 'visible'
        this.collapse.el.style.transform = `translate3d(${x.toFixed(1)}px, ${top.toFixed(1)}px, 0) translateX(-50%)`
      } else {
        this.collapse.el.style.visibility = 'hidden'
      }
    }

    if (this.tooltip) {
      const p = this.current.get(this.tooltip.id)
      if (p && this.nodeElById.get(this.tooltip.id)?.style.visibility === 'visible') {
        const s = project(p)
        const top = s.y - this.tooltipCardHeight / 2 - 10
        this.tooltip.el.style.visibility = s.behind ? 'hidden' : 'visible'
        this.tooltip.el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${top.toFixed(1)}px, 0) translate(-50%, -100%)`
      } else {
        this.tooltip.el.style.visibility = 'hidden'
      }
    }
  }
}
