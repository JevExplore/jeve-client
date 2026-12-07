import type { MouseEvent } from 'react'
import { Link } from 'react-router'

import { JevELogo } from '@/common/components'
import { useGuestTransition } from '@/router/guest-transition-context'
import { PATHS } from '@/router/paths'

import BrandWave from './BrandWave'

/**
 * Figma 로그인 카드 왼쪽 (Brand Shape · Brand Copy)
 * 오른쪽 물결 경계가 출렁임 (BrandWave). Figma에 있던 아래 큰 공은 뺌
 */
export default function BrandPanel() {
  const { navigateWithWave, preload } = useGuestTransition()

  const handleLandingClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return
    }
    event.preventDefault()
    navigateWithWave(PATHS.LANDING)
  }

  return (
    <div className="relative h-full w-120 shrink-0">
      <BrandWave className="absolute inset-0 size-full overflow-visible" />

      <div className="absolute top-16 left-16 flex w-85 flex-col text-on-brand">
        {/* 로고를 누르면 첫 화면(랜딩)으로 */}
        <Link
          to={PATHS.LANDING}
          aria-label="JevE 첫 화면으로"
          onPointerEnter={() => preload(PATHS.LANDING)}
          onFocus={() => preload(PATHS.LANDING)}
          onClick={handleLandingClick}
          className="self-start rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
        >
          <JevELogo tone="white" className="block h-8" />
        </Link>
        <p className="mt-24 text-label-eyebrow">WELCOME</p>
        <p className="mt-3 text-title-display">
          JevE에 오신 것을
          <br />
          환영합니다
        </p>
      </div>
    </div>
  )
}
