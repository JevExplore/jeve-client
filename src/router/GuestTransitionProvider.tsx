import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { DESKTOP_MEDIA } from '@/features/landing/constants'
import {
  GuestTransitionContext,
  preloadGuestPage,
  type GuestTransitionTarget,
} from '@/router/guest-transition-context'
import {
  createWaveTiming,
  drawWaveCover,
  drawWaveDissolve,
  readWaveTokens,
  WAVE_DISSOLVE_MS,
} from '@/router/wave-overlay'

/**
 * 랜딩(`/`) ↔ 로그인(`/login`) 사이의 오른쪽 → 왼쪽 3겹 물결 전환을 관리.
 * - 움직임 줄이기 설정이거나 좁은 창(HeroStatic)에서는 즉시 이동
 * - 전환 중에는 뒤쪽 랜딩 캔버스/스크롤을 멈추고, 화면이 완전히 덮인 시점에 라우트를 바꿔 프레임 튐을 방지
 */
export default function GuestTransitionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rafRef = useRef(0)
  const activeRef = useRef(false)
  const [transitioning, setTransitioning] = useState(false)

  useEffect(() => {
    const cancelWave = () => {
      if (!activeRef.current) return
      cancelAnimationFrame(rafRef.current)
      activeRef.current = false
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)
      setTransitioning(false)
    }

    window.addEventListener('popstate', cancelWave)
    return () => {
      window.removeEventListener('popstate', cancelWave)
      cancelAnimationFrame(rafRef.current)
      activeRef.current = false
    }
  }, [])

  const preload = useCallback((to: GuestTransitionTarget) => {
    void preloadGuestPage(to).catch(() => {})
  }, [])

  const navigateWithWave = useCallback(
    (to: GuestTransitionTarget) => {
      if (activeRef.current || location.pathname === to) return

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const wide = window.matchMedia(DESKTOP_MEDIA).matches
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')

      if (reducedMotion || !wide || !canvas || !ctx) {
        void navigate(to)
        return
      }

      activeRef.current = true
      setTransitioning(true)

      const tokens = readWaveTokens()
      const timing = createWaveTiming(to)
      const chunkReady = preloadGuestPage(to).catch(() => {})

      let chunkLoaded = false
      void chunkReady.finally(() => {
        chunkLoaded = true
      })

      let width = window.innerWidth
      let height = window.innerHeight
      const syncSize = () => {
        width = window.innerWidth
        height = window.innerHeight
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.round(width * dpr)
        canvas.height = Math.round(height * dpr)
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
      syncSize()

      const startAt = performance.now()
      let phase: 'cover' | 'mount' | 'dissolve' = 'cover'
      let covered = false
      let mountFrames = 0
      let dissolveStartAt = 0

      const frame = (now: number) => {
        if (!activeRef.current) return
        const resized = window.innerWidth !== width || window.innerHeight !== height
        if (resized) syncSize()

        if (phase === 'cover') {
          const elapsed = now - startAt
          if (elapsed < timing.coverDoneAt) {
            drawWaveCover(ctx, width, height, elapsed, timing, tokens)
          } else if (!covered || resized) {
            drawWaveDissolve(ctx, width, height, 0, timing, tokens)
            covered = true
          }

          if (elapsed >= timing.coverDoneAt && chunkLoaded) {
            phase = 'mount'
            mountFrames = 0
            window.scrollTo(0, 0)
            void navigate(to, { state: { fromWaveTransition: true } })
          }
          rafRef.current = requestAnimationFrame(frame)
          return
        }

        if (phase === 'mount') {
          // 대상 화면 마운트 · 첫 페인트가 끝날 때까지 마지막 겹으로 가려 둠 (2프레임)
          if (resized) drawWaveDissolve(ctx, width, height, 0, timing, tokens)
          mountFrames += 1
          if (mountFrames >= 2) {
            phase = 'dissolve'
            dissolveStartAt = now
          }
          rafRef.current = requestAnimationFrame(frame)
          return
        }

        const dissolveProgress = (now - dissolveStartAt) / WAVE_DISSOLVE_MS
        drawWaveDissolve(ctx, width, height, dissolveProgress, timing, tokens)

        if (dissolveProgress < 1) {
          rafRef.current = requestAnimationFrame(frame)
          return
        }

        ctx.clearRect(0, 0, width, height)
        activeRef.current = false
        setTransitioning(false)
      }

      rafRef.current = requestAnimationFrame(frame)
    },
    [location.pathname, navigate],
  )

  const value = useMemo(
    () => ({ transitioning, navigateWithWave, preload }),
    [transitioning, navigateWithWave, preload],
  )

  return (
    <GuestTransitionContext value={value}>
      {children}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={
          transitioning
            ? 'pointer-events-none fixed inset-0 z-100 size-full'
            : 'pointer-events-none fixed inset-0 z-100 hidden size-full'
        }
      />
    </GuestTransitionContext>
  )
}
