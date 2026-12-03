import { motion, useReducedMotion, useTime, useTransform, type MotionValue } from 'motion/react'

type Point = [number, number]

/** Figma Brand Shape 오른쪽 경계 (위 → 아래, 3차 곡선 2개). 이 모양은 그대로 두고 물결만 얹음 */
const EDGE: [Point, Point, Point, Point][] = [
  [
    [420, 0],
    [500, 110],
    [430, 250],
    [455, 380],
  ],
  [
    [455, 380],
    [472, 470],
    [430, 540],
    [395, 600],
  ],
]

/** 곡선 하나를 나누는 점 수 — 물결이 각지지 않게 촘촘히 */
const STEPS = 40

const cubic = (a: number, b: number, c: number, d: number, t: number) => {
  const u = 1 - t
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
}

/** 경계 위 점들 (한 번만 계산) */
const EDGE_POINTS: Point[] = EDGE.flatMap(([p0, p1, p2, p3], segment) =>
  Array.from({ length: STEPS + (segment === EDGE.length - 1 ? 1 : 0) }, (_, i) => {
    const t = i / STEPS
    return [cubic(p0[0], p1[0], p2[0], p3[0], t), cubic(p0[1], p1[1], p2[1], p3[1], t)] as Point
  }),
)

interface Layer {
  /** 원래 경계에서 오른쪽으로 밀어낸 거리 (px) */
  offset: number
  /** 물결 높이 · 길이 (px), 한 번 지나가는 시간 (초), 시작 위상 */
  amplitude: number
  length: number
  period: number
  phase: number
  opacity: number
}

/** 뒤 → 앞. 뒤 두 겹은 옅게 비치고, 속도와 위상이 달라 앞 경계 뒤로 숨었다 나왔다 함 */
const LAYERS: Layer[] = [
  { offset: 24, amplitude: 9, length: 460, period: 11, phase: 0.55, opacity: 0.14 },
  { offset: 11, amplitude: 7, length: 400, period: 8.5, phase: 0.25, opacity: 0.3 },
  { offset: 0, amplitude: 5, length: 360, period: 7, phase: 0, opacity: 1 },
]

/** time(ms)일 때 한 겹의 경계 — 위아래 끝은 카드 모서리에 붙어 있게 물결을 줄임 */
function layerPath({ offset, amplitude, length, period, phase }: Layer, time: number) {
  const seconds = time / 1000
  const points = EDGE_POINTS.map(([x, y]) => {
    const fade = Math.sin((Math.PI * y) / 600)
    const wave = amplitude * Math.sin(2 * Math.PI * (y / length - seconds / period + phase))
    return `${(x + offset + wave * fade).toFixed(1)} ${y.toFixed(1)}`
  })
  return `M0 0L${points.join('L')}L0 600Z`
}

function WaveLayer({
  layer,
  time,
  still,
}: {
  layer: Layer
  time: MotionValue<number>
  still: boolean
}) {
  const d = useTransform(time, (t) => layerPath(layer, t))
  return (
    <motion.path
      fill="url(#brand-wave-fill)"
      fillOpacity={layer.opacity}
      d={still ? layerPath(layer, 0) : d}
    />
  )
}

/**
 * 로그인 카드 왼쪽 빨간 면 (Figma Brand Shape)
 * 오른쪽 경계는 원래 모양 그대로, 옅은 겹 두 개가 뒤에서 다른 속도로 같이 흘러감
 */
export default function BrandWave({ className }: { className?: string }) {
  const still = useReducedMotion() ?? false
  const time = useTime()

  return (
    <svg viewBox="0 0 480 600" preserveAspectRatio="none" aria-hidden className={className}>
      <defs>
        <linearGradient id="brand-wave-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-sk-red)" />
          <stop offset="0.6" stopColor="var(--color-red-550)" />
          <stop offset="1" stopColor="var(--color-orange-500)" />
        </linearGradient>
      </defs>
      {LAYERS.map((layer) => (
        <WaveLayer key={layer.offset} layer={layer} time={time} still={still} />
      ))}
    </svg>
  )
}
