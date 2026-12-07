import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { DESKTOP_MEDIA } from '@/features/landing/constants'
import { loadHeroLanyard } from '@/features/landing/load-hero-lanyard'
import {
  GuestTransitionContext,
  preloadGuestPage,
  type GuestTransitionTarget,
} from '@/router/guest-transition-context'
import { PATHS } from '@/router/paths'
import {
  createWaveTiming,
  drawWaveCover,
  drawWaveDissolve,
  readWaveTokens,
  WAVE_DISSOLVE_MS,
} from '@/router/wave-overlay'

/** 청크 프리로드 응답 대기 상한 (ms) — 초과 시 오버레이를 정리해 화면 잠김 방지 */
const MAX_CHUNK_WAIT_MS = 5000
/** 대상 화면 마운트 신호 대기 상한 (ms) — 에러 바운더리 등 예외 상황 대비 */
const MAX_MOUNT_WAIT_MS = 2000

/**
 * 랜딩(`/`) ↔ 로그인(`/login`) 사이의 오른쪽 → 왼쪽 3겹 물결 전환을 관리.
 * - 움직임 줄이기 설정이거나 좁은 창(HeroStatic)에서는 즉시 이동
 * - 전환 중에는 뒤쪽 랜딩 캔버스/스크롤과 포인터 입력을 막고, 화면이 완전히 덮인 시점에 라우트를 바꿔 프레임 튐을 방지
 */
export default function GuestTransitionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rafRef = useRef(0)
  const activeRef = useRef(false)
  /** 시간 초과로 물결 없이 넘긴 이동의 목적지. 끝나기 전에 같은 곳을 또 누르면 이력이 두 번 쌓여서 막음 */
  const pendingFallbackRef = useRef<GuestTransitionTarget | null>(null)
  const mountedTargetRef = useRef<GuestTransitionTarget | null>(null)
  const [transitioning, setTransitioning] = useState(false)

  const finishWave = useCallback(() => {
    if (!activeRef.current) return
    cancelAnimationFrame(rafRef.current)
    activeRef.current = false
    const canvas = canvasRef.current
    if (canvas) {
      canvas.width = 0
      canvas.height = 0
    }
    setTransitioning(false)
  }, [])

  useEffect(() => {
    window.addEventListener('popstate', finishWave)
    return () => {
      window.removeEventListener('popstate', finishWave)
      cancelAnimationFrame(rafRef.current)
      activeRef.current = false
    }
  }, [finishWave])

  const preload = useCallback((to: GuestTransitionTarget) => {
    void preloadGuestPage(to).catch(() => {})
  }, [])

  const notifyRouteMounted = useCallback((path: GuestTransitionTarget) => {
    mountedTargetRef.current = path
  }, [])

  const navigateWithWave = useCallback(
    (to: GuestTransitionTarget) => {
      if (activeRef.current || pendingFallbackRef.current === to || location.pathname === to) return

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const wide = window.matchMedia(DESKTOP_MEDIA).matches
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')

      if (reducedMotion || !wide || !canvas || !ctx) {
        void navigate(to)
        return
      }

      const tokens = readWaveTokens()
      if (Object.values(tokens).some((color) => color === '')) {
        void navigate(to)
        return
      }

      activeRef.current = true
      setTransitioning(true)

      const timing = createWaveTiming(to)
      const chunk = { ready: false, failed: false }
      void preloadGuestPage(to).then(
        () => {
          chunk.ready = true
        },
        () => {
          chunk.failed = true
        },
      )
      if (to === PATHS.LANDING) {
        void loadHeroLanyard().catch(() => {})
      }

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
      let mountStartAt = 0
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

          const chunkTimedOut = !chunk.ready && elapsed >= timing.coverDoneAt + MAX_CHUNK_WAIT_MS
          // 실패: 같은 문서에서 다시 받으면 실패가 남아 있을 수 있어 문서를 새로 요청
          if (chunk.failed) {
            finishWave()
            window.location.assign(to)
            return
          }
          // 시간 초과: 받던 청크를 그대로 쓰게 물결만 걷고 라우터로 이동 (화면은 Suspense 대기 표시)
          if (chunkTimedOut) {
            pendingFallbackRef.current = to
            finishWave()
            const clearPending = () => {
              pendingFallbackRef.current = null
            }
            void Promise.resolve(navigate(to)).then(clearPending, clearPending)
            return
          }

          if (elapsed >= timing.coverDoneAt && chunk.ready) {
            phase = 'mount'
            mountStartAt = now
            mountedTargetRef.current = null
            void navigate(to, { state: { fromWaveTransition: true } })
          }
          rafRef.current = requestAnimationFrame(frame)
          return
        }

        if (phase === 'mount') {
          // 대상 페이지의 마운트(랜딩은 3D 첫 프레임) 신호를 받은 뒤 디졸브 시작
          if (resized) drawWaveDissolve(ctx, width, height, 0, timing, tokens)
          if (mountedTargetRef.current === to || now - mountStartAt >= MAX_MOUNT_WAIT_MS) {
            phase = 'dissolve'
            dissolveStartAt = now
          }
          rafRef.current = requestAnimationFrame(frame)
          return
        }

        const dissolveProgress = (now - dissolveStartAt) / WAVE_DISSOLVE_MS
        if (dissolveProgress >= 1) {
          finishWave()
          return
        }

        drawWaveDissolve(ctx, width, height, dissolveProgress, timing, tokens)
        rafRef.current = requestAnimationFrame(frame)
      }

      rafRef.current = requestAnimationFrame(frame)
    },
    [finishWave, location.pathname, navigate],
  )

  const value = useMemo(
    () => ({ transitioning, navigateWithWave, preload, notifyRouteMounted }),
    [transitioning, navigateWithWave, preload, notifyRouteMounted],
  )

  return (
    <GuestTransitionContext value={value}>
      {children}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`fixed inset-0 z-100 size-full ${transitioning ? 'pointer-events-auto' : 'hidden'}`}
      />
    </GuestTransitionContext>
  )
}
