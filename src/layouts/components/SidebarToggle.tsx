import { Icon } from '@/common/components'
import { useLayoutStore } from '@/common/stores/layout-store'

export const SIDEBAR_ID = 'app-sidebar'

/** 사이드바 접기 · 펼치기 버튼 (Figma icon/panel-left) */
export default function SidebarToggle() {
  const sidebarOpen = useLayoutStore((state) => state.sidebarOpen)
  const toggleSidebar = useLayoutStore((state) => state.toggleSidebar)

  return (
    <button
      type="button"
      aria-label={sidebarOpen ? '사이드바 접기' : '사이드바 펼치기'}
      aria-expanded={sidebarOpen}
      aria-controls={SIDEBAR_ID}
      onClick={toggleSidebar}
      className="flex shrink-0 rounded-xs text-icon-default transition-colors hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus"
    >
      <Icon name="panel-left" />
    </button>
  )
}
