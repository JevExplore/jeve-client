import { LAYERS, type LayerId } from './layered-layout'

/** 2.5D 입장 애니메이션 길이 (ms) */
export const INTRO_DURATION_MS = 2600
/** 처음 시선 — 정면 수평에 가깝게 봐서 층이 위아래로 갈라지는 게 또렷하게 보이게 */
export const INTRO_START_VIEW = { theta: Math.PI / 2, phi: 1.48, radiusRatio: 1.45 }

/** 판 한 장을 잠깐 보여 준 뒤 펼치기 시작하는 때 (raw) */
const UNFOLD_AT = 0.14
/** 카드 · 선이 나오기 시작하는 때 (raw) — 판이 거의 다 펼쳐진 뒤 */
const CARDS_AT = 0.5

const CENTER_INDEX = LAYERS.findIndex(({ id }) => id === 'work')

export const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3)
export const easeOutQuint = (t: number) => 1 - Math.pow(1 - clamp01(t), 5)
export const easeInOutQuart = (t: number) => {
  const x = clamp01(t)
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2
}
export const easeOutBack = (t: number) => {
  const x = clamp01(t)
  const c1 = 1.65
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}

/** raw(0~1) 중 [start, start + width] 구간의 진행도 */
const span = (raw: number, start: number, width: number) => clamp01((raw - start) / width)

/** 가운데 층(work)에서 몇 층 떨어졌는지 (0: work, 1: 도메인 · 고객사 · 인재, 2: 기술) */
export const layerDistance = (id: LayerId) =>
  Math.abs(LAYERS.findIndex((layer) => layer.id === id) - CENTER_INDEX)

/** 카메라 진행도 — 처음 10%는 정면 시선을 유지하다가 기본 각도로 올라감 */
export const introCamera = (raw: number) => easeInOutQuart(span(raw, 0.1, 0.86))

/**
 * 층 하나의 진행도 — 판 높이 · 크기 · 진하기, 카드 퍼짐 · 진하기 (모두 0 → 1)
 * 처음엔 4개 판이 가운데 높이에 포개져 한 장으로 보이고, 가운데에 가까운 층부터 차례로 떨어져 나옴
 */
export function introLayer(raw: number, id: LayerId) {
  const dist = layerDistance(id)
  const unfoldAt = UNFOLD_AT + Math.max(0, dist - 1) * 0.08
  return {
    rise: dist === 0 ? 1 : easeOutBack(span(raw, unfoldAt, 0.42)),
    scale: lerp(0.8, 1, easeOutQuint(span(raw, UNFOLD_AT, 0.44))),
    // 바깥 판은 떨어져 나올 때 나타나서 겹친 판이 진하게 보이지 않게 (처음엔 가운데 판 한 장만)
    planeAlpha:
      dist === 0 ? easeOutCubic(span(raw, 0, 0.12)) : easeOutCubic(span(raw, unfoldAt, 0.1)),
    // 이름표는 판이 펼쳐져 제 높이로 나설 때 나타나게 (겹쳐 있을 땐 이름표끼리 겹쳐 순서가 뒤섞여 보임)
    labelAlpha:
      dist === 0 ? easeOutCubic(span(raw, 0, 0.28)) : easeOutCubic(span(raw, unfoldAt + 0.1, 0.24)),
    // 카드는 판이 거의 다 펼쳐진 뒤에 가운데 층부터 나와서 퍼짐
    spread: easeOutBack(span(raw, CARDS_AT + dist * 0.05, 0.36)),
    nodeAlpha: easeOutCubic(span(raw, CARDS_AT - 0.02 + dist * 0.05, 0.22)),
  }
}

/** 연결선 진행도 — 뻗는 정도 · 진하기 (카드가 퍼지는 동안 함께 뻗음) */
export function introEdges(raw: number) {
  return {
    progress: easeInOutQuart(span(raw, CARDS_AT + 0.04, 0.4)),
    alpha: easeOutCubic(span(raw, CARDS_AT, 0.18)),
  }
}
