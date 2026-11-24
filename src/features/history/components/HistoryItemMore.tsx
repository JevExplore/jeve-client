import { useEffect, useRef } from 'react'

import { Icon, Menu } from '@/common/components'
import { cn } from '@/common/utils/cn'

interface HistoryItemMoreProps {
  title: string
  pinned: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 처음 그려질 때 포커스 (이름 변경을 키보드로 끝낸 뒤 그 줄로 돌아오게) */
  focusOnMount: boolean
  onTogglePin: () => void
  onRename: () => void
  onDelete: () => void
}

/** 질문 줄 오른쪽 '⋯' 버튼과 그 메뉴 (Figma Item Menu 227:3362). 줄에 마우스를 올리면 보임 */
export default function HistoryItemMore({
  title,
  pinned,
  open,
  onOpenChange,
  focusOnMount,
  onTogglePin,
  onRename,
  onDelete,
}: HistoryItemMoreProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)

  // 이 버튼이 새로 그려질 때 한 번만 (다른 이유로 다시 그려질 땐 포커스를 뺏지 않음)
  useEffect(() => {
    if (focusOnMount) buttonRef.current?.focus()
  }, [focusOnMount])

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={`${title} 더보기`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className={cn(
          'relative z-10 flex size-4 shrink-0 items-center justify-center rounded-xs text-icon-default transition-opacity hover:text-icon-primary focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-focus',
          open ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
        )}
      >
        <Icon name="more-horizontal" size={16} />
      </button>
      {open && (
        <Menu
          anchorRef={buttonRef}
          aria-label={`${title} 메뉴`}
          onClose={() => onOpenChange(false)}
          items={[
            { label: pinned ? '고정 해제' : '고정', icon: 'pin', onSelect: onTogglePin },
            { label: '이름 변경', icon: 'pencil', onSelect: onRename },
            { label: '삭제', icon: 'trash', tone: 'danger', separated: true, onSelect: onDelete },
          ]}
        />
      )}
    </>
  )
}
