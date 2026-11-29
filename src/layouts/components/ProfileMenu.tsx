import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { logout } from '@/api/session'
import { Menu, Profile } from '@/common/components'
import { PATHS } from '@/router/paths'

interface ProfileMenuProps {
  name: string
  role: string
}

/** 사이드바 왼쪽 아래 프로필. 누르면 설정 · 로그아웃 메뉴가 위로 열림 */
export default function ProfileMenu({ name, role }: ProfileMenuProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()

  const handleLogout = () => {
    // 화면은 바로 로그아웃(store를 비움). 서버 refresh token 폐기는 뒤에서 이어서 함
    void logout()
    void navigate(PATHS.LOGIN, { replace: true })
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={`${name} 계정 메뉴`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full rounded-md text-left transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-focus aria-expanded:bg-subtle"
      >
        {/* 아바타 가운데를 메뉴 아이콘 가운데(x 34)에 맞춤 → 접힌 레일의 아바타와 같은 자리라 접고 펼칠 때 안 움직임 */}
        <Profile name={name} role={role} className="pl-1.25" />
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
