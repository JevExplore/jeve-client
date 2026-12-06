import { createContext, use } from 'react'

import { PATHS } from '@/router/paths'

export type GuestTransitionTarget = typeof PATHS.LOGIN | typeof PATHS.LANDING

export interface GuestTransitionContextValue {
  /** 랜딩 ↔ 로그인 물결 전환이 진행 중인지 (랜딩 캔버스 · 스크롤 일시 정지용) */
  transitioning: boolean
  /** 오른쪽 → 왼쪽 3겹 물결 전환 후 대상 화면으로 이동 */
  navigateWithWave: (to: GuestTransitionTarget) => void
  /** 대상 화면의 lazy 번들을 미리 받아 둠 (전환 직후 깜빡임 방지) */
  preload: (to: GuestTransitionTarget) => void
  /** 대상 화면이 DOM에 마운트됐음을 알려 디졸브를 시작하게 함 */
  notifyRouteMounted: (path: GuestTransitionTarget) => void
}

export const GuestTransitionContext = createContext<GuestTransitionContextValue | null>(null)

let loginChunkPromise: Promise<unknown> | null = null
let landingChunkPromise: Promise<unknown> | null = null

export function preloadGuestPage(to: GuestTransitionTarget): Promise<unknown> {
  if (to === PATHS.LOGIN) {
    loginChunkPromise ??= import('@/pages/LoginPage').catch((error: unknown) => {
      loginChunkPromise = null
      throw error
    })
    return loginChunkPromise
  }
  landingChunkPromise ??= import('@/pages/LandingPage').catch((error: unknown) => {
    landingChunkPromise = null
    throw error
  })
  return landingChunkPromise
}

export function useGuestTransition(): GuestTransitionContextValue {
  const ctx = use(GuestTransitionContext)
  if (!ctx) throw new Error('GuestTransitionProvider가 필요합니다.')
  return ctx
}
