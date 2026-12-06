import { useCallback, useEffect, useLayoutEffect, useState } from 'react'

import {
  DESKTOP_MEDIA,
  HeroJourney,
  HeroStatic,
  LandingHeader,
  setSmoothScrollPaused,
  startSmoothScroll,
  useMediaQuery,
} from '@/features/landing'
import { useGuestTransition } from '@/router/guest-transition-context'
import { PATHS } from '@/router/paths'

/** 로그인 전 첫 화면 (jeve-landing-demo를 옮김) — 로그인한 사람은 GuestOnly가 역할 첫 화면으로 보냄 */
export default function LandingPage() {
  const wide = useMediaQuery(DESKTOP_MEDIA)
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const { transitioning, notifyRouteMounted } = useGuestTransition()
  // 나비 데이터를 못 불러오면 빈 장면 대신 글만 있는 화면으로
  const [unavailable, setUnavailable] = useState(false)
  const handleUnavailable = useCallback(() => setUnavailable(true), [])
  const animated = wide && !reducedMotion && !unavailable

  const markLandingReady = useCallback(() => {
    notifyRouteMounted(PATHS.LANDING)
  }, [notifyRouteMounted])

  useLayoutEffect(() => {
    if (!animated) markLandingReady()
  }, [animated, markLandingReady])

  // 부드러운 스크롤은 랜딩에 있는 동안만 (다른 화면으로 가면 끔)
  useEffect(() => (animated ? startSmoothScroll() : undefined), [animated])
  useEffect(() => {
    if (animated) setSmoothScrollPaused(transitioning)
  }, [animated, transitioning])

  return (
    <div className="min-h-screen bg-page text-primary">
      <LandingHeader />
      <main>
        {animated ? (
          <HeroJourney
            onUnavailable={handleUnavailable}
            paused={transitioning}
            onReady={markLandingReady}
          />
        ) : (
          <HeroStatic />
        )}
      </main>
    </div>
  )
}
