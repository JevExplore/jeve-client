import { useId } from 'react'

import { cn } from '@/common/utils/cn'

import type { DailyApproval } from '../../types'

// Figma Plot (178:4198) 기준: 폭 332, 그래프 바닥 164, 눈금 간격 75
const WIDTH = 332
const BASELINE = 164
const PLOT_HEIGHT = 150
const STEP = 25

/**
 * 점들을 부드러운 곡선으로 잇는 path — 단조 보간 (Fritsch–Carlson, d3 curveMonotoneX와 같음).
 * 이웃한 두 점 사이에서 곡선이 두 값 밖으로 나가지 않아 0인 날 사이에서 0 아래로 안 내려감
 */
function smoothPath(points: { x: number; y: number }[]) {
  const n = points.length
  if (n === 0) return ''
  if (n === 1) return `M ${points[0].x} ${points[0].y}`
  const dx = points.slice(1).map((p, i) => p.x - points[i].x)
  const secant = points.slice(1).map((p, i) => (p.y - points[i].y) / dx[i])
  const tangent = points.map((_, i) => {
    if (i === 0) return secant[0]
    if (i === n - 1) return secant[n - 2]
    const [m0, m1] = [secant[i - 1], secant[i]]
    // 오르다 내리거나 평평한 곳은 기울기 0 (넘치지 않게)
    if (m0 * m1 <= 0) return 0
    const w0 = 2 * dx[i] + dx[i - 1]
    const w1 = dx[i] + 2 * dx[i - 1]
    return (w0 + w1) / (w0 / m0 + w1 / m1)
  })
  return points.reduce((d, p, i) => {
    if (i === 0) return `M ${p.x} ${p.y}`
    const prev = points[i - 1]
    const third = dx[i - 1] / 3
    const c1 = { x: prev.x + third, y: prev.y + tangent[i - 1] * third }
    const c2 = { x: p.x - third, y: p.y - tangent[i] * third }
    return `${d} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p.x} ${p.y}`
  }, '')
}

/** 요일별 승인 건수 곡선 그래프 — 오늘 값에 말풍선 */
export default function TrendLineChart({ data }: { data: DailyApproval[] }) {
  const gradientId = useId()
  const max = Math.max(STEP, Math.ceil(Math.max(...data.map((d) => d.count)) / STEP) * STEP)
  const points = data.map((d, i) => ({
    ...d,
    x: ((i + 0.5) * WIDTH) / data.length,
    y: BASELINE - (d.count / max) * PLOT_HEIGHT,
  }))
  const line = smoothPath(points)
  const area = `${line} L ${points.at(-1)?.x} ${BASELINE} L ${points[0]?.x} ${BASELINE} Z`
  // 위 · 가운데 눈금은 점선, 바닥은 실선
  const gridLines = [
    { y: BASELINE - PLOT_HEIGHT, dashed: true },
    { y: BASELINE - PLOT_HEIGHT / 2, dashed: true },
    { y: BASELINE, dashed: false },
  ]
  const today = points.find((p) => p.isToday)

  return (
    <div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${WIDTH} ${BASELINE + 1}`}
          className="block w-full overflow-visible"
          role="img"
          aria-label={`요일별 승인: ${data.map((d) => `${d.dayLabel} ${d.count}건`).join(', ')}`}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-data-positive)" stopOpacity={0.16} />
              <stop offset="100%" stopColor="var(--color-data-positive)" stopOpacity={0} />
            </linearGradient>
          </defs>

          {gridLines.map(({ y, dashed }) => (
            <line
              key={y}
              x1={0}
              x2={WIDTH}
              y1={y}
              y2={y}
              strokeDasharray={dashed ? '3 3' : undefined}
              className="stroke-(--border-color-divider)"
            />
          ))}

          <path d={area} fill={`url(#${gradientId})`} />
          <path d={line} fill="none" strokeWidth={2} className="stroke-data-positive" />

          {/* 오늘은 채운 큰 점, 나머지는 속이 빈 작은 점 */}
          {points.map((p) => (
            <circle
              key={p.dayLabel}
              cx={p.x}
              cy={p.y}
              r={p.isToday ? 4 : 2}
              strokeWidth={2}
              className={
                p.isToday
                  ? 'fill-data-positive stroke-(--background-color-surface)'
                  : 'fill-(--background-color-surface) stroke-data-positive'
              }
            />
          ))}
        </svg>

        {today && (
          <span
            className="absolute -translate-x-3/4 -translate-y-full rounded-sm bg-selected px-2 py-1 text-badge whitespace-nowrap text-on-brand"
            style={{
              left: `${(today.x / WIDTH) * 100}%`,
              top: `calc(${(today.y / (BASELINE + 1)) * 100}% - 0.6875rem)`,
            }}
          >
            오늘 {today.count}건
          </span>
        )}
      </div>

      <div className="mt-2.5 grid" style={{ gridTemplateColumns: `repeat(${data.length}, 1fr)` }}>
        {points.map((p) => (
          <span
            key={p.dayLabel}
            className={cn(
              'text-center',
              p.isToday ? 'text-small-strong text-primary' : 'text-small text-placeholder',
            )}
          >
            {p.dayLabel}
          </span>
        ))}
      </div>
    </div>
  )
}
