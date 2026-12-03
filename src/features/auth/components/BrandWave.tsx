import { motion, useReducedMotion, useTime, useTransform } from 'motion/react'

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

/** 물결 — 길고 느린 물결 하나만 아래로 흘려보냄 (px · 초) */
const WAVE = { amplitude: 6, length: 360, period: 7 }

/** time(ms)일 때 경계 — 위아래 끝은 카드 모서리에 붙어 있게 물결을 줄임 */
function edgePath(time: number) {
  const seconds = time / 1000
  const { amplitude, length, period } = WAVE
  const points = EDGE_POINTS.map(([x, y]) => {
    const fade = Math.sin((Math.PI * y) / 600)
    const wave = amplitude * Math.sin(2 * Math.PI * (y / length - seconds / period))
    return `${(x + wave * fade).toFixed(1)} ${y.toFixed(1)}`
  })
  return `M0 0L${points.join('L')}L0 600Z`
}

const STILL = edgePath(0)

/**
 * 로그인 카드 왼쪽 빨간 면 (Figma Brand Shape)
 * 오른쪽 경계는 원래 모양 그대로, 그 위로 길고 느린 물결이 위에서 아래로 계속 흘러감
 */
export default function BrandWave({ className }: { className?: string }) {
  const reduce = useReducedMotion()
  const time = useTime()
  const d = useTransform(time, edgePath)

  return (
    <svg viewBox="0 0 480 600" preserveAspectRatio="none" aria-hidden className={className}>
      <defs>
        <linearGradient id="brand-wave-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-sk-red)" />
          <stop offset="0.6" stopColor="var(--color-red-550)" />
          <stop offset="1" stopColor="var(--color-orange-500)" />
        </linearGradient>
      </defs>
      <motion.path fill="url(#brand-wave-fill)" d={reduce ? STILL : d} />
    </svg>
  )
}
