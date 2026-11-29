import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'

import { useLayoutStore } from '@/common/stores/layout-store'

/**
 * 사이드바 열림 상태 — 옆에 붙는 사이드바(sidebarOpen, 저장)와 본문 위로 덮는 사이드바(overlayOpen)
 * 덮는 사이드바는
 * - 화면을 옮기거나 Esc를 누르면 닫힘
 * - 열리면 사이드바 첫 항목으로, 닫히면 펼치기 버튼으로 포커스를 옮김 (뒤 본문은 inert라 포커스가 사라지지 않게)
 */
export function useSidebarState(overlay: boolean) {
  const sidebarOpen = useLayoutStore((state) => state.sidebarOpen)
  const toggleSidebar = useLayoutStore((state) => state.toggleSidebar)
  const overlayOpen = useLayoutStore((state) => state.overlayOpen)
  const setOverlayOpen = useLayoutStore((state) => state.setOverlayOpen)
  const location = useLocation()
  const asideRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  /** 사이드바 위 로고 링크. aside 밖에 있지만 사이드바와 같이 inert가 됨 */
  const logoRef = useRef<HTMLAnchorElement>(null)

  const covering = overlay && overlayOpen

  // 덮는 사이드바는 화면을 옮기면 닫음 (질문을 고르면 바로 결과가 보이게)
  useEffect(() => {
    setOverlayOpen(false)
  }, [location.key, setOverlayOpen])

  useEffect(() => {
    if (!covering) return
    const aside = asideRef.current
    const toggleButton = toggleRef.current
    const logo = logoRef.current
    aside?.querySelector<HTMLElement>('a[href], button:not([disabled])')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOverlayOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      // 닫히면 사이드바 안이나 로고(이제 inert)에 있던 포커스를 펼치기 버튼으로
      const active = document.activeElement
      if (!active || active === document.body || active === logo || aside?.contains(active)) {
        toggleButton?.focus()
      }
    }
  }, [covering, setOverlayOpen])

  return {
    open: overlay ? overlayOpen : sidebarOpen,
    toggle: overlay ? () => setOverlayOpen(!overlayOpen) : toggleSidebar,
    close: () => setOverlayOpen(false),
    /** 덮는 사이드바가 열려 본문을 가리는 중 */
    covering,
    asideRef,
    toggleRef,
    logoRef,
  }
}
