import type { Ref } from 'react'

import { Icon } from '@/common/components'

export const SIDEBAR_ID = 'app-sidebar'
export const SIDEBAR_TOGGLE_ID = 'app-sidebar-toggle'

interface SidebarToggleProps {
  open: boolean
  onToggle: () => void
  ref?: Ref<HTMLButtonElement>
}

/** 사이드바 접기 · 펼치기 버튼 (Figma icon/panel-left) */
export default function SidebarToggle({ open, onToggle, ref }: SidebarToggleProps) {
  return (
    <button
      ref={ref}
      id={SIDEBAR_TOGGLE_ID}
      type="button"
      aria-label={open ? '사이드바 접기' : '사이드바 펼치기'}
      aria-expanded={open}
      aria-controls={SIDEBAR_ID}
      onClick={onToggle}
      className="flex shrink-0 rounded-xs text-icon-default transition-colors hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus"
    >
      <Icon name="panel-left" />
    </button>
  )
}
