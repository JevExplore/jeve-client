import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'

import type { IconName } from '@/common/components/Icon/icons'
import { useDismiss } from '@/common/hooks/useDismiss'

import MenuItemButton from './MenuItemButton'

export interface MenuItem {
  label: string
  /** 없으면 아이콘 자리만 비워 둠 (고른 항목에만 체크를 붙이는 필터 메뉴) */
  icon?: IconName
  onSelect: () => void
  /** danger: 삭제처럼 되돌릴 수 없는 일 (빨강) */
  tone?: 'default' | 'danger'
  /** 이 항목 위에 구분선 */
  separated?: boolean
  /** 아직 못 쓰는 항목 (흐리게, 눌러도 아무 일 없음). 옆에 짧은 안내를 붙일 수 있음 */
  disabled?: boolean
  hint?: string
}

interface MenuProps {
  /** 메뉴를 연 버튼 — 그 아래에 붙여 띄우고, 닫히면 포커스를 돌려줌 */
  anchorRef: RefObject<HTMLElement | null>
  items: MenuItem[]
  onClose: () => void
  'aria-label': string
}

/** 메뉴와 버튼 사이 간격 (px) */
const GAP = 4
/** 메뉴가 화면 끝에 붙지 않게 남기는 여백 (px) */
const EDGE = 8

/**
 * Figma Item Menu (227:3362) — 더보기(⋯) 메뉴
 * 사이드바처럼 넘치는 부분을 자르는 곳 안에서도 보이게 body에 띄움.
 * 버튼 아래에 열고, 아래 자리가 모자라면 위로 · 오른쪽이 모자라면 왼쪽으로 당김. 위아래 다 모자라면 메뉴 안에서 스크롤.
 * ↑↓로 이동, Esc · 바깥 클릭 · 스크롤이면 닫힘
 */
export default function Menu({ anchorRef, items, onClose, 'aria-label': ariaLabel }: MenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{
    top: number
    left: number
    maxHeight: number
  } | null>(null)

  // 보이지 않게 한 번 그려 메뉴 크기를 잰 뒤 자리를 정함 (그리기 전이라 깜빡이지 않음)
  useLayoutEffect(() => {
    const anchor = anchorRef.current
    const menu = menuRef.current
    if (!anchor || !menu) return
    const a = anchor.getBoundingClientRect()
    const m = menu.getBoundingClientRect()
    // 아래 · 위 중 다 들어가는 쪽, 둘 다 모자라면 넓은 쪽에 열고 넘치는 만큼은 메뉴 안에서 스크롤
    const below = Math.max(0, window.innerHeight - EDGE - a.bottom - GAP)
    const above = Math.max(0, a.top - GAP - EDGE)
    const opensBelow = m.height <= below || below >= above
    const maxHeight = opensBelow ? below : above
    setPosition({
      top: opensBelow ? a.bottom + GAP : a.top - GAP - Math.min(m.height, maxHeight),
      left: Math.max(EDGE, Math.min(a.left, window.innerWidth - EDGE - m.width)),
      maxHeight,
    })
  }, [anchorRef])

  // 열리면 첫 항목에 포커스
  useEffect(() => {
    if (position) menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
  }, [position])

  useDismiss(menuRef, anchorRef, onClose)

  const closeAndReturnFocus = () => {
    onClose()
    anchorRef.current?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const index = buttons.indexOf(document.activeElement as HTMLElement)
    if (event.key === 'Escape') {
      event.preventDefault()
      // 메뉴만 닫고, 덮는 사이드바 같은 바깥 Esc 처리까지 가지 않게
      event.stopPropagation()
      closeAndReturnFocus()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      buttons[(index + step + buttons.length) % buttons.length]?.focus()
    } else if (event.key === 'Tab') {
      onClose()
    }
  }

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      style={position ?? { top: 0, left: 0, visibility: 'hidden' }}
      className="fixed z-50 flex w-46 flex-col gap-0.5 overflow-y-auto overscroll-contain rounded-popover border border-subtle bg-surface p-1.5 shadow-popover"
    >
      {items.map((item) => (
        <div key={item.label} className="contents">
          {item.separated && <hr aria-hidden className="border-subtle" />}
          <MenuItemButton
            item={item}
            onSelect={() => {
              if (item.disabled) return
              // 메뉴를 연 버튼으로 포커스를 먼저 돌려둠 (대화상자를 열면 닫힐 때 그 버튼으로 돌아옴)
              closeAndReturnFocus()
              item.onSelect()
            }}
          />
        </div>
      ))}
    </div>,
    document.body,
  )
}
