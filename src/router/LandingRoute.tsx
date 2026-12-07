import { lazy, Suspense } from 'react'

// GuestOnly가 화면을 그릴 때(로그인 안 했을 때)만 불러옴 — 라우트 lazy로 두면 로그인한 사람도
// 역할 첫 화면으로 넘어가기 전에 랜딩 코드(gsap · lenis)를 받음
const LandingPage = lazy(() => import('@/pages/LandingPage'))

/** `/` — 로그인 전 랜딩 */
export default function LandingRoute() {
  return (
    // 물결 전환이 시간 초과로 먼저 걷히거나 첫 방문에 청크가 늦을 때 빈 화면 대신 보임
    <Suspense
      fallback={
        <main
          role="status"
          className="grid min-h-screen place-items-center bg-page text-body text-secondary"
        >
          소개 화면을 불러오는 중이에요.
        </main>
      }
    >
      <LandingPage />
    </Suspense>
  )
}
