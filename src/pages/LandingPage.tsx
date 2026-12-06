import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router'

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
  const location = useLocation()
  const navigationType = useNavigationType()
  const wide = useMediaQuery(DESKTOP_MEDIA)
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const { transitioning, notifyRouteMounted } = useGuestTransition()
  const fromWave =
    (location.state as { fromWaveTransition?: unknown } | null)?.fromWaveTransition === true
  // 물결 전환 복귀 시에는 사원증이 화면 위 밖에서 떨어지지 않고 디졸브 시점에 바로 보이게
  const [skipBadgeIntro] = useState(() => transitioning && navigationType === 'PUSH' && fromWave)
  // 나비 데이터를 못 불러오면 빈 장면 대신 글만 있는 화면으로
  const [unavailable, setUnavailable] = useState(false)
  const handleUnavailable = useCallback(() => setUnavailable(true), [])
  const animated = wide && !reducedMotion && !unavailable

  useLayoutEffect(() => {
    if (navigationType === 'PUSH' && fromWave) window.scrollTo(0, 0)
  }, [location.key, navigationType, fromWave])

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
            badgeIntro={!skipBadgeIntro}
          />
        ) : (
          <HeroStatic />
        )}
      </main>
    </div>
  )
}
