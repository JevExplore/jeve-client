interface DonutSegment {
  key: string
  value: number
  /** 선 색 클래스 (예: stroke-data-positive) */
  strokeClassName: string
}

interface DonutChartProps {
  segments: DonutSegment[]
  /** 가운데 큰 숫자 */
  total: number
  /** 가운데 숫자 아래 설명 */
  caption: string
  label: string
}

// Figma Donut (178:4130) 기준: 지름 188, 안쪽 반지름 비율 0.74, 조각 사이 0.05rad
const SIZE = 188
const OUTER = SIZE / 2
const INNER = OUTER * 0.74
const RADIUS = (OUTER + INNER) / 2
const THICKNESS = OUTER - INNER
const GAP = 0.05
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/** 조각이 12시에서 시계 방향으로 이어지는 도넛 그래프 */
export default function DonutChart({ segments, total, caption, label }: DonutChartProps) {
  const sum = segments.reduce((acc, s) => acc + s.value, 0)
  let offset = 0

  return (
    <div className="relative size-47 shrink-0">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="size-full -rotate-90"
        role="img"
        aria-label={label}
      >
        {sum > 0 &&
          segments.map((s) => {
            const angle = (s.value / sum) * 2 * Math.PI
            const length = Math.max(angle - GAP, 0) * RADIUS
            const dash = `${length} ${CIRCUMFERENCE - length}`
            const circle = (
              <circle
                key={s.key}
                cx={OUTER}
                cy={OUTER}
                r={RADIUS}
                fill="none"
                strokeWidth={THICKNESS}
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                className={s.strokeClassName}
              />
            )
            offset += angle * RADIUS
            return circle
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-title-large text-primary">{total}</span>
        <span className="text-small text-placeholder">{caption}</span>
      </div>
    </div>
  )
}
