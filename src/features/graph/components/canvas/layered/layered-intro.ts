import { LAYERS, type LayerId } from './layered-layout'

/** 2.5D 입장 애니메이션 길이 (ms) */
export const INTRO_DURATION_MS = 2200
/** 처음 시선 — 정면 수평에 가깝게 봐서 층이 위아래로 갈라지는 게 또렷하게 보이게 */
export const INTRO_START_VIEW = { theta: Math.PI / 2, phi: 1.48, radiusRatio: 1.16 }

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

/** 가운데 층(work)에서 몇 층 떨어졌는지 (0: work, 1: 고객사 · 인재, 2: 도메인 · 기술) */
export const layerDistance = (id: LayerId) =>
  Math.abs(LAYERS.findIndex((layer) => layer.id === id) - CENTER_INDEX)

/** 카메라 진행도 — 처음 10%는 정면 시선을 유지하다가 기본 각도로 올라감 */
export const introCamera = (raw: number) => easeInOutQuart(span(raw, 0.1, 0.86))

/** 층 하나의 진행도 — 판 높이 · 크기 · 진하기, 카드 퍼짐 · 진하기 (모두 0 → 1) */
export function introLayer(raw: number, id: LayerId) {
  const dist = layerDistance(id)
  return {
    rise: dist === 0 ? 1 : easeOutBack(span(raw, 0.08 + (dist - 1) * 0.11, 0.54)),
    scale: lerp(dist === 0 ? 0.84 : 0.74, 1, easeOutQuint(span(raw, dist * 0.08, 0.44))),
    planeAlpha: easeOutCubic(span(raw, dist * 0.06, 0.28)),
    // 이름표는 판이 갈라져 제 높이로 나설 때 나타나게 (갈라지기 전엔 가운데 이름표와 겹쳐 순서가 뒤섞여 보임)
    labelAlpha:
      dist === 0
        ? easeOutCubic(span(raw, 0, 0.28))
        : easeOutCubic(span(raw, 0.08 + (dist - 1) * 0.11 + 0.1, 0.24)),
    spread: easeOutBack(span(raw, 0.1 + dist * 0.08, 0.48)),
    nodeAlpha: easeOutCubic(span(raw, 0.06 + dist * 0.07, 0.3)),
  }
}

/** 연결선 진행도 — 뻗는 정도 · 진하기 (카드가 퍼지는 동안 함께 뻗음) */
export function introEdges(raw: number) {
  return {
    progress: easeInOutQuart(span(raw, 0.14, 0.58)),
    alpha: easeOutCubic(span(raw, 0.12, 0.24)),
  }
}
