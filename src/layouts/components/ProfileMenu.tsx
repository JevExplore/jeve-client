import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { Avatar, Menu, Profile } from '@/common/components'
import { PATHS } from '@/router/paths'

interface ProfileMenuProps {
  name: string
  role: string
  /** 접힌 레일에서는 아바타만 (누르면 사이드바를 펼치지 않고 같은 메뉴를 바로 띄움) */
  compact?: boolean
}

/** 사이드바 왼쪽 아래 프로필. 누르면 설정 · 로그아웃 메뉴가 위로 열림 */
export default function ProfileMenu({ name, role, compact = false }: ProfileMenuProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()

  // 로그아웃하면 첫 화면(랜딩)으로. 실제 로그아웃은 랜딩(GuestOnly)이 그려진 뒤에 함 — 여기서 바로 store를 비우면
  // 아직 내려가지 않은 지금 화면의 RequireRole이 /login으로 보내서 랜딩 이동을 덮어씀
  const handleLogout = () => {
    void navigate(PATHS.LANDING, { replace: true, state: { signOut: true } })
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={`${name} 계정 메뉴`}
        aria-haspopup="menu"
        aria-expanded={open}
        title={compact ? name : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={
          compact
            ? 'flex size-10 items-center justify-center rounded-full transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-focus aria-expanded:bg-subtle'
            : 'w-full rounded-md text-left transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-focus aria-expanded:bg-subtle'
        }
      >
        {compact ? (
          <Avatar name={name} />
        ) : (
          // 아바타 가운데를 메뉴 아이콘 가운데(x 34)에 맞춤 → 접힌 레일의 아바타와 같은 자리라 접고 펼칠 때 안 움직임
          <Profile name={name} role={role} className="pl-1.25" />
        )}
      </button>
      {open && (
        <Menu
          anchorRef={buttonRef}
          aria-label="계정 메뉴"
          onClose={() => setOpen(false)}
          items={[
            { label: '설정', icon: 'sliders', disabled: true, hint: '준비 중', onSelect: () => {} },
            { label: '로그아웃', icon: 'log-out', separated: true, onSelect: handleLogout },
          ]}
        />
      )}
    </>
  )
}
