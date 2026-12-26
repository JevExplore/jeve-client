import type { CSSProperties, Ref } from 'react'

import { Icon, type IconName } from '@/common/components'
import { cn } from '@/common/utils/cn'

/** 고른 노드 아래에 띄울 버튼. 둘 다 없으면 아무것도 안 띄움 */
export interface NodeActionHandlers {
  /** 고른 노드가 사람이면 상세 모달 열기 */
  onOpenDetail?: () => void
  /** 고른 사람을 비교에 담거나 뺌 */
  compare?: { added: boolean; onToggle: () => void }
  /** 그 노드에서 펼친 이웃(그 아래로 더 펼친 것까지) 접기 */
  onCollapse?: () => void
}

interface NodeActionsProps extends NodeActionHandlers {
  ref?: Ref<HTMLDivElement>
  style?: CSSProperties
  className?: string
}

/** 고른 노드 아래 중앙에 붙는 버튼 줄 — 상세보기 · 비교에 담기 · 접기 */
export default function NodeActions({
  ref,
  onOpenDetail,
  compare,
  onCollapse,
  style,
  className,
}: NodeActionsProps) {
  return (
    <div ref={ref} style={style} className={cn('flex items-center gap-1.5', className)}>
      {onOpenDetail && (
        <ActionChip icon="user" label="상세보기" title="이 사람 상세 보기" onClick={onOpenDetail} />
      )}
      {compare && (
        <ActionChip
          icon={compare.added ? 'check' : 'plus'}
          label={compare.added ? '비교에서 빼기' : '비교에 담기'}
          title={compare.added ? '비교에서 빼기' : '비교에 담기 (Shift를 누르고 눌러도 담겨요)'}
          selected={compare.added}
          onClick={compare.onToggle}
        />
      )}
      {onCollapse && (
        <ActionChip
          icon="minus"
          label="접기"
          title="이 노드에서 펼친 것 접기"
          onClick={onCollapse}
        />
      )}
    </div>
  )
}

function ActionChip({
  icon,
  label,
  title,
  selected = false,
  onClick,
}: {
  icon: IconName
  label: string
  title: string
  /** 이미 담은 것처럼 켜진 상태 */
  selected?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      // 누를 때 그래프가 빈 곳 누르기 · 끌기로 받지 않게
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
      title={title}
      className={cn(
        'pointer-events-auto flex h-6 cursor-pointer items-center gap-0.5 rounded-full border pr-2 pl-1.5 text-caption-strong whitespace-nowrap shadow-float transition-colors select-none',
        selected
          ? 'border-transparent bg-chip-selected text-primary'
          : 'border-subtle bg-surface text-secondary hover:border-strong hover:text-primary',
      )}
    >
      <Icon name={icon} size={12} />
      {label}
    </button>
  )
}
