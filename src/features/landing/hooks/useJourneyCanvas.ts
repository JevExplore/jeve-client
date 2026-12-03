import { useEffect, useRef, type RefObject } from 'react'

import butterflyUrl from '../assets/butterfly-3d.json?url'
import type { ButterflyData } from '../types'
import { buildButterfly, offsetLeftIn, offsetTopIn } from '../utils/butterfly'
import { drawJourney, emptyScene, readCanvasTokens, type JourneyScene } from '../utils/draw-journey'

/** 헤더 높이 + 여유 — 나비가 헤더 밑으로 들어가지 않게 */
const NAV_SPACE = 104

/** 첫 장면 사원증 기울기 (deg) — HeroJourney의 사원증 rotate와 같은 값 */
export const BADGE_TILT = -5

/**
 * 나비 점 캔버스를 매 프레임 그림 (스크롤 진행도 · 고른 노드는 ref로 받아 다시 그리기 없이 반영)
 * 돌려준 ref를 캔버스 · 무대 · 장면 글 · 돋보기에 붙임. scene은 누르기 처리(burstAt · nodeAt)가 같이 씀
 */
export function useJourneyCanvas(
  progress: RefObject<number>,
  selectedId: RefObject<string>,
  enabled: boolean,
  /** 나비 데이터를 못 불러옴 — 빈 장면 대신 글만 있는 화면으로 바꾸게 알림 */
  onUnavailable: () => void,
) {
  const sceneRef = useRef<JourneyScene>(emptyScene())
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  /** 첫 장면 글 · 둘째 장면 글 — 나비는 그 반대쪽 빈 자리에 */
  const heroCopyRef = useRef<HTMLDivElement>(null)
  const page2CopyRef = useRef<HTMLDivElement>(null)
  const loupeRef = useRef<HTMLDivElement>(null)
  /** 첫 장면 사원증 — 나비가 오른쪽 위 모서리에 앉음 */
  const badgeRef = useRef<HTMLDivElement>(null)
  const badgeLogoRef = useRef<HTMLDivElement>(null)

  // 나비 점 데이터는 한 번만 불러와 준비
  useEffect(() => {
    const controller = new AbortController()
    fetch(butterflyUrl, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`나비 데이터 ${res.status}`)
        const data = (await res.json()) as ButterflyData
        sceneRef.current.model = buildButterfly(data)
      })
      .catch(() => {
        if (!controller.signal.aborted) onUnavailable()
      })
    return () => controller.abort()
  }, [onUnavailable])

  useEffect(() => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    const ctx = canvas?.getContext('2d')
    if (!enabled || !canvas || !stage || !ctx) return
    const tokens = readCanvasTokens(stage)
    const scene = sceneRef.current
    let dpr = 1

    const resize = () => {
      const rect = stage.getBoundingClientRect()
      const w = Math.max(320, Math.round(rect.width))
      const h = Math.max(320, Math.round(rect.height))
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      scene.width = w
      scene.height = h
      const heroCopy = heroCopyRef.current
      const page2Copy = page2CopyRef.current
      const logo = badgeLogoRef.current
      scene.heroFromLogo = !!logo
      if (logo) {
        // 나비 점이 로고 자리에서 시작 (처음엔 안 보이고, 스크롤하면 로고 대신 나타나 흩어짐)
        // 사원증은 위 가운데를 축으로 BADGE_TILT만큼 기울어 있음 — 로고 가운데를 같이 돌려 실제 화면 자리를 구함
        // (getBoundingClientRect는 스크롤 중 떨어지는 transform까지 들어가 쓰지 않음)
        const lw = logo.offsetWidth
        const lh = logo.offsetHeight
        let cx = offsetLeftIn(logo, stage) + lw / 2
        let cy = offsetTopIn(logo, stage) + lh / 2
        const badge = badgeRef.current
        if (badge) {
          const px = offsetLeftIn(badge, stage) + badge.offsetWidth / 2
          const py = offsetTopIn(badge, stage)
          const rad = (BADGE_TILT * Math.PI) / 180
          const dx = cx - px
          const dy = cy - py
          cx = px + dx * Math.cos(rad) - dy * Math.sin(rad)
          cy = py + dx * Math.sin(rad) + dy * Math.cos(rad)
        }
        scene.heroBox = {
          left: cx - lw / 2,
          right: cx + lw / 2,
          top: cy - lh / 2,
          bottom: cy + lh / 2,
        }
      } else {
        scene.heroBox = heroCopy
          ? { left: 24, right: offsetLeftIn(heroCopy, stage) - 32, top: NAV_SPACE, bottom: h - 32 }
          : null
      }
      scene.p2Box = page2Copy
        ? {
            left: offsetLeftIn(page2Copy, stage) + page2Copy.offsetWidth + 56,
            right: w - 24,
            top: NAV_SPACE,
            bottom: h - 28,
          }
        : null
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(stage)

    let raf = 0
    const start = performance.now()
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const loupe = drawJourney(ctx, scene, {
        tokens,
        now,
        t: (now - start) / 1000,
        p: progress.current,
        selectedId: selectedId.current,
      })
      const loupeEl = loupeRef.current
      if (loupe && loupeEl) {
        loupeEl.style.opacity = loupe.opacity.toFixed(3)
        loupeEl.style.transform = `translate3d(${loupe.x.toFixed(1)}px, ${loupe.y.toFixed(1)}px, 0) scale(${loupe.scale.toFixed(3)}) rotate(${loupe.rotate.toFixed(1)}deg)`
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
    }
  }, [enabled, progress, selectedId])

  return {
    sceneRef,
    canvasRef,
    stageRef,
    heroCopyRef,
    page2CopyRef,
    loupeRef,
    badgeRef,
    badgeLogoRef,
  }
}
