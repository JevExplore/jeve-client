import { IconButton } from '@/common/components'
import { cn } from '@/common/utils/cn'

interface ZoomControlsProps {
  onZoomIn: () => void
  onZoomOut: () => void
  onFit: () => void
  className?: string
}

/** Figma Zoom (82:361) — 확대 · 축소 · 화면에 맞추기 */
export default function ZoomControls({ onZoomIn, onZoomOut, onFit, className }: ZoomControlsProps) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <IconButton icon="plus" aria-label="확대" onClick={onZoomIn} />
      <IconButton icon="minus" aria-label="축소" onClick={onZoomOut} />
      <IconButton icon="maximize" aria-label="그래프 전체 보기" onClick={onFit} />
    </div>
  )
}
