/** 나비 점 데이터 (`assets/butterfly-3d.json`) — positions · colors는 점마다 [x, y, z] / [r, g, b] (0~1) */
export interface ButterflyData {
  count: number
  positions: number[]
  colors: number[]
}

/** 랜딩 그래프 노드 종류 (사람 · 프로젝트 · 고객사 · 기술) */
export type LandingNodeKind = 'person' | 'project' | 'client' | 'skill'

/** 나비 점 하나 (가운데로 옮긴 3D 좌표 · 점 색 · 날아갈 때 쓰는 값) */
export interface ButterflyPoint {
  x: number
  y: number
  z: number
  r: number
  g: number
  b: number
  /** 0~1. 장면마다 이 값이 기준보다 작은 점만 그림 (점 수를 장면마다 다르게) */
  keepRank: number
  /** 첫 장면 → 둘째 장면으로 날아갈 때 점마다 늦게 출발하는 정도 · 흩어지는 방향 · 세기 */
  delay: number
  dirX: number
  dirY: number
  amp: number
}

/** 화면에 투영한 점 자리 (px) */
export interface ScreenPoint {
  sx: number
  sy: number
  z: number
}

/** 첫 장면에서 점 하나가 이웃 점들로 잠깐 뻗는 선 묶음 (누르거나 저절로) */
export interface Burst {
  id: number
  originIdx: number
  targets: number[]
  createdAt: number
  /** 저절로 뻗는 선은 천천히, 하나씩 차례로 */
  slow: boolean
}

/** 랜딩 그래프 노드 — 나비 점 중 (targetBx, targetBy)에 가장 가까운 점에 붙음 */
export interface LandingNode {
  id: string
  label: string
  sub: string
  kind: LandingNodeKind
  targetBx: number
  targetBy: number
  /** 둘째 장면(돋보기)에도 나오는지 · 그때 아래 줄 · 자리 (돋보기를 피해 옮긴 자리) */
  inPage2?: boolean
  page2Sub?: string
  page2Bx?: number
  page2By?: number
}

export interface LandingEdge {
  from: string
  to: string
  /** 선 옆에 쓰는 연결 근거 */
  reason: string
  inPage2?: boolean
}

export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export interface Bounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

/** 나비 점을 준비한 결과 (한 번만 계산) */
export interface ButterflyModel {
  pts: ButterflyPoint[]
  bounds: Bounds
  /** 날개 펼친 방향 (주축) — 날갯짓할 때 이 축을 따라 접힘 */
  spanUx: number
  spanUy: number
  /** 노드 id → 붙은 점 번호 (셋째 장면 · 둘째 장면) */
  nodePoint: Record<string, number>
  nodePointP2: Record<string, number>
}
