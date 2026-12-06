import type { MouseEvent } from 'react'
import { Link } from 'react-router'

import { JevELogo } from '@/common/components'
import { useGuestTransition } from '@/router/guest-transition-context'
import { PATHS } from '@/router/paths'

import { scrollToY } from '../utils/smooth-scroll'

/** 랜딩 위에 떠 있는 헤더 — 왼쪽 로고(맨 위로), 오른쪽 로그인 */
export default function LandingHeader() {
  const { navigateWithWave, preload } = useGuestTransition()

  const handleLoginClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return
    }
    event.preventDefault()
    navigateWithWave(PATHS.LOGIN)
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="flex h-landing-nav items-center justify-between gap-3 px-6 xl:px-14">
        <a
          href="#hero"
          aria-label="JevE 맨 위로"
          onClick={(event) => {
            event.preventDefault()
            scrollToY(0)
          }}
          className="rounded-full px-4 py-2 focus-visible:outline-2 focus-visible:outline-focus"
        >
          <JevELogo className="h-6" />
        </a>
        <Link
          to={PATHS.LOGIN}
          onPointerEnter={() => preload(PATHS.LOGIN)}
          onFocus={() => preload(PATHS.LOGIN)}
          onClick={handleLoginClick}
          className="inline-flex h-11 items-center rounded-full bg-selected px-6 text-label-button text-on-brand transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          로그인
        </Link>
      </div>
    </header>
  )
}
