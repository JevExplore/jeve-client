import type { CSSProperties, Ref } from 'react'

import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'

interface CollapseChipProps {
  ref?: Ref<HTMLButtonElement>
  onCollapse: () => void
  style?: CSSProperties
  className?: string
}

/** 고른 노드 아래 중앙에 붙는 접기 버튼 — 그 노드에서 펼쳐 둔 이웃(그 아래로 더 펼친 것까지)을 접음 */
export default function CollapseChip({ ref, onCollapse, style, className }: CollapseChipProps) {
  return (
    <button
      ref={ref}
      type="button"
      // 누를 때 그래프가 빈 곳 누르기 · 끌기로 받지 않게
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation()
        onCollapse()
      }}
      style={style}
      title="이 노드에서 펼친 것 접기"
      className={cn(
        'pointer-events-auto flex h-6 cursor-pointer items-center gap-0.5 rounded-full border border-subtle bg-surface pr-2 pl-1.5 text-caption-strong whitespace-nowrap text-secondary shadow-float transition-colors select-none hover:border-strong hover:text-primary',
        className,
      )}
    >
      <Icon name="minus" size={12} />
      접기
    </button>
  )
}
