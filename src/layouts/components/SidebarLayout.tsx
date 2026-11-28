import type { ReactNode } from 'react'
import { Outlet } from 'react-router'

import { JevELogo } from '@/common/components'
import { cn } from '@/common/utils/cn'

import { useSidebarState } from '../hooks/useSidebarState'
import ProfileMenu from './ProfileMenu'
import SidebarToggle, { SIDEBAR_ID } from './SidebarToggle'

interface SidebarLayoutProps {
  /** 사이드바 가운데 내용 (메뉴, 질문 기록 등) */
  children: ReactNode
  user: { name: string; role: string }
  /**
   * 사이드바를 본문 위로 덮어서 염 (Figma User1 / Main – 사이드바 열림 (가림 · 확정) 93:444)
   * 그래프처럼 넓은 화면이 밀리지 않게. 처음엔 닫혀 있고, 바깥을 누르거나 Esc · 화면 이동이면 닫힘
   */
  overlay?: boolean
}

// 사이드바가 열리고 닫히는 속도 (화면 이동과 로고 사라짐을 같은 속도로)
const MOTION = 'duration-300 ease-out motion-reduce:transition-none'

/**
 * User1 · User2 공용 레이아웃 (Figma User1 / Home 67:77, Top Bar 88:433)
 * - 위쪽 60px 줄은 항상 유지 → 접고 펼칠 때 화면은 좌우로만 움직임
 * - 접기 버튼 · 로고는 한 자리에 고정, 사이드바는 폭만 260px ↔ 0으로 부드럽게 바뀜
 * - 접으면 로고 · 프로필 모두 숨기고 펼치기 버튼만 남김
 */
export default function SidebarLayout({ children, user, overlay = false }: SidebarLayoutProps) {
  const { open, toggle, close, covering, asideRef, toggleRef } = useSidebarState(overlay)

  return (
    // 화면 높이에 고정하고 본문(main) 안에서만 스크롤 → 목록이 줄고 늘어도 화면 전체가 출렁이지 않음
    <div className="flex h-screen bg-page">
      {/* 접기 버튼 + 로고: 같은 자리 (x 24, 60px 줄 가운데). 접으면 로고는 사이드바와 함께 사라짐 */}
      <div className="fixed top-0 left-0 z-30 flex h-15 items-center gap-3 pl-6">
        <SidebarToggle ref={toggleRef} open={open} onToggle={toggle} />
        <span
          aria-hidden={!open}
          className={cn(
            'flex transition-opacity',
            MOTION,
            open ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
        >
          <JevELogo className="h-6.5 text-brand" />
        </span>
      </div>

      {/* 덮는 사이드바 뒤의 막 — 누르면 닫힘 */}
      {overlay && (
        <div
          aria-hidden
          onClick={close}
          className={cn(
            'fixed inset-0 z-10 bg-scrim transition-opacity',
            MOTION,
            covering ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
        />
      )}

      <aside
        ref={asideRef}
        id={SIDEBAR_ID}
        inert={!open}
        className={cn(
          'h-full shrink-0 overflow-hidden transition-[width]',
          MOTION,
          overlay && 'fixed inset-y-0 left-0 z-20 bg-page',
          open ? 'w-65' : 'w-0',
        )}
      >
        {/* 안쪽 폭은 260px 고정 → 닫히는 동안 글자가 줄바꿈되지 않고 밀려 나감 */}
        <div
          className={cn(
            'flex h-full w-65 flex-col px-3 pb-3',
            !overlay && 'border-r border-subtle',
          )}
        >
          <div className="h-15 shrink-0" />
          <div className="mt-1.5 flex min-h-0 flex-1 flex-col">{children}</div>
          <ProfileMenu name={user.name} role={user.role} />
        </div>
      </aside>

      {/* 덮는 사이드바가 열린 동안 뒤 본문은 누르거나 키보드로 갈 수 없게 */}
      <div inert={covering} className="flex min-w-0 flex-1 flex-col">
        {/* 위쪽 60px 줄 (접기 버튼 자리). 본문만 스크롤되므로 이 줄은 늘 위에 남음 */}
        <div aria-hidden className="h-15 shrink-0" />
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
