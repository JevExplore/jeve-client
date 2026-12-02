import { useEffect } from 'react'

import {
  DESKTOP_MEDIA,
  HeroJourney,
  HeroStatic,
  LandingHeader,
  startSmoothScroll,
  useMediaQuery,
} from '@/features/landing'

/** 로그인 전 첫 화면 (jeve-landing-demo를 옮김) — 로그인한 사람은 GuestOnly가 역할 첫 화면으로 보냄 */
export default function LandingPage() {
  const wide = useMediaQuery(DESKTOP_MEDIA)
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const animated = wide && !reducedMotion

  // 부드러운 스크롤은 랜딩에 있는 동안만 (다른 화면으로 가면 끔)
  useEffect(() => (animated ? startSmoothScroll() : undefined), [animated])

  return (
    <div className="min-h-screen bg-page text-primary">
      <LandingHeader />
      <main>{animated ? <HeroJourney /> : <HeroStatic />}</main>
    </div>
  )
}
