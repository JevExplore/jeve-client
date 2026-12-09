import { IconButton } from '@/common/components'
import { cn } from '@/common/utils/cn'

/** 누를 때마다 차례로 바뀌는 배율 (%) — 그 사이는 마우스 휠로 */
const PRESETS = [25, 50, 75, 100]

/** 지금 배율보다 큰 다음 단계 (100% 이상이면 25%로 돌아감) */
const nextPreset = (percent: number | undefined) =>
  PRESETS.find((preset) => percent === undefined || preset > percent) ?? PRESETS[0]!

interface ZoomControlsProps {
  /** 지금 배율 (%) — 아직 모르면 비움 */
  zoomPercent?: number
  /** 배율을 바꿈 (1 = 100%) */
  onZoomTo: (level: number) => void
  onFit: () => void
  className?: string
}

/** 오른쪽 아래 — 지금 배율(누르면 25 → 50 → 75 → 100%) 아래 화면에 맞추기. 세로로 쌓아 아래 줄 버튼과 안 겹치게 */
export default function ZoomControls({
  zoomPercent,
  onZoomTo,
  onFit,
  className,
}: ZoomControlsProps) {
  const next = nextPreset(zoomPercent)
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <button
        type="button"
        onClick={() => onZoomTo(next / 100)}
        title={`${next}%로 보기`}
        aria-label={`배율 ${zoomPercent ?? ''}%, 누르면 ${next}%`}
        className="group inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-subtle bg-surface text-small-strong tracking-tight tabular-nums shadow-float transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        {/* 평소엔 지금 배율, 마우스를 올리면 누르면 바뀔 배율을 빨간 글자로 미리 보여 줌 (36px 칸이라 화살표 없이 숫자만) */}
        <span className="text-primary group-hover:hidden">{zoomPercent ?? '—'}%</span>
        <span className="hidden text-brand group-hover:inline">{next}%</span>
      </button>
      <IconButton icon="maximize" aria-label="그래프 전체 보기" onClick={onFit} />
    </div>
  )
}
