import type { ReactNode } from 'react'
import { Link, Outlet, useMatch } from 'react-router'

import { Avatar, JevELogo } from '@/common/components'
import { cn } from '@/common/utils/cn'

import { useSidebarState } from '../hooks/useSidebarState'
import ProfileMenu from './ProfileMenu'
import SidebarToggle, { SIDEBAR_ID, SIDEBAR_TOGGLE_ID } from './SidebarToggle'

interface SidebarLayoutProps {
  /** 사이드바 가운데 내용 (메뉴, 질문 기록 등) */
  children: ReactNode
  /** 접었을 때 레일에 남길 아이콘들 (RailItem). expand: 사이드바 펼치기 (질문 기록 아이콘 등) */
  rail: (expand: () => void) => ReactNode
  user: { name: string; role: string }
  /** 로고를 누르면 가는 첫 화면 (User1 /search, User2 /admin) */
  home: string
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
 * - 위쪽 60px 줄(접기 버튼 · 로고 자리)은 사이드바 · 레일 안에만 둠. 본문은 맨 위부터 씀
 * - 접기 버튼 · 로고는 한 자리에 고정, 사이드바는 폭만 260px ↔ 68px로 부드럽게 바뀜
 * - 접으면 아이콘만 있는 레일이 남음 (ChatGPT, Claude처럼). 로고는 숨기고 프로필은 아바타만
 */
export default function SidebarLayout({
  children,
  rail,
  user,
  home,
  overlay = false,
}: SidebarLayoutProps) {
  const { open, toggle, close, covering, asideRef, toggleRef, logoRef } = useSidebarState(overlay)
  const onHome = useMatch(home) !== null

  // 레일에서 펼치면 누른 버튼이 바로 inert가 돼서 포커스가 사라짐. 늘 보이는 펼치기 버튼으로 먼저 옮김
  // (덮는 사이드바는 useSidebarState가 펼친 메뉴 첫 항목으로 옮김)
  const expandFromRail = () => {
    if (!overlay) document.getElementById(SIDEBAR_TOGGLE_ID)?.focus({ preventScroll: true })
    toggle()
  }

  return (
    // 화면 높이에 고정하고 본문(main) 안에서만 스크롤 → 목록이 줄고 늘어도 화면 전체가 출렁이지 않음
    <div className="flex h-screen bg-page">
      {/* 접기 버튼 + 로고: 같은 자리 (x 24, 60px 줄 가운데). 접으면 로고는 사이드바와 함께 사라짐.
          본문이 맨 위부터라 이 줄은 그래프 위에 겹침 → 줄 자체는 누르기를 통과시키고 버튼 · 펼친 로고만 받음 */}
      <div className="pointer-events-none fixed top-0 left-0 z-30 flex h-15 items-center gap-3 pl-6 [&>button]:pointer-events-auto">
        <SidebarToggle ref={toggleRef} open={open} onToggle={toggle} />
        {/* 로고를 누르면 역할 첫 화면으로. 접혀서 안 보일 때는 누르거나 Tab으로 가지 않게 */}
        <Link
          ref={logoRef}
          to={home}
          onClick={(event) => {
            // 새 탭 열기(⌘·Ctrl·Shift·Alt, 가운데 버튼)는 브라우저에 맡김
            if (
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            ) {
              return
            }
            // 이미 첫 화면이면 다시 이동하지 않음. 같은 주소로 가면 입력창이 새로 그려져 쓰던 질문이 지워짐
            // (비우고 싶으면 '새 질문'을 누름)
            if (onHome) event.preventDefault()
          }}
          aria-label="JevE 홈"
          inert={!open}
          className={cn(
            'flex rounded-xs transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
            MOTION,
            open ? 'pointer-events-auto opacity-100' : 'opacity-0',
          )}
        >
          <JevELogo className="h-6.5 text-brand" />
        </Link>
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
        className={cn(
          'relative h-full shrink-0 overflow-hidden border-r border-subtle transition-[width]',
          MOTION,
          overlay && 'fixed inset-y-0 left-0 z-20 bg-page',
          overlay && open && 'border-transparent',
          open ? 'w-65' : 'w-17',
        )}
      >
        {/* 펼친 사이드바. 안쪽 폭은 260px 고정 → 접히는 동안 글자가 줄바꿈되지 않고 밀려 나감 */}
        <div
          inert={!open}
          className={cn(
            'flex h-full w-65 flex-col px-3 pb-3 transition-opacity',
            MOTION,
            open ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
        >
          <div className="h-15 shrink-0" />
          <div className="mt-1.5 flex min-h-0 flex-1 flex-col">{children}</div>
          <ProfileMenu name={user.name} role={user.role} />
        </div>

        {/* 접힌 레일 (68px). 펼치기 버튼(x 24)과 아이콘 가운데가 맞음 */}
        <div
          inert={open}
          className={cn(
            'absolute inset-y-0 left-0 flex w-17 flex-col items-center pb-3 transition-opacity',
            MOTION,
            open ? 'pointer-events-none opacity-0' : 'opacity-100',
          )}
        >
          <div className="h-15 shrink-0" />
          {/* 창 높이가 낮으면 아이콘 줄만 스크롤 (아바타는 아래 고정).
              아이콘 간격은 펼친 메뉴(gap-0.5)와 같게 → 접고 펼치며 겹쳐 보일 때 아이콘이 위아래로 안 어긋남 */}
          <nav
            aria-label="사이드바 바로가기"
            className="mt-1.5 flex min-h-0 flex-1 flex-col items-center gap-0.5 overflow-y-auto"
          >
            {rail(expandFromRail)}
          </nav>
          {/* 계정 메뉴는 펼친 사이드바 아래에 있어서 아바타를 누르면 펼침.
              펼친 프로필 줄(56px)과 같은 높이에 두어 아바타 세로 위치를 맞춤.
              칸 안에 위아래 여백이 있어서 따로 띄우지 않음 (낮은 창에서 메뉴 자리를 덜 차지하게) */}
          <div className="flex h-14 shrink-0 items-center">
            <button
              type="button"
              aria-label={`사이드바 펼치기 (${user.name})`}
              title={user.name}
              onClick={expandFromRail}
              className="flex size-10 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-focus"
            >
              <Avatar name={user.name} />
            </button>
          </div>
        </div>
      </aside>

      {/* 덮는 사이드바는 fixed라 자리를 안 차지함. 레일 폭만큼 본문을 비워 둠 */}
      {overlay && <div aria-hidden className="w-17 shrink-0" />}

      {/* 덮는 사이드바가 열린 동안 뒤 본문은 누르거나 키보드로 갈 수 없게 */}
      {/* 접기 버튼 · 로고는 늘 레일(68px)이나 사이드바(260px) 폭 안에 있어서 본문은 맨 위부터 씀.
          위 여백은 화면마다 줌 (User2 머리 28px, 결과 화면 16px) */}
      <div inert={covering} className="flex min-w-0 flex-1 flex-col">
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
