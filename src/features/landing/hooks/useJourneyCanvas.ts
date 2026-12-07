import { useEffect, useRef, type RefObject } from 'react'

import butterflyUrl from '../assets/butterfly-3d.json?url'
import type { LanyardApi } from '../components/lanyard/Lanyard'
import type { ButterflyData } from '../types'
import { buildButterfly, offsetLeftIn, offsetTopIn } from '../utils/butterfly'
import { drawJourney, emptyScene, readCanvasTokens, type JourneyScene } from '../utils/draw-journey'
import { BADGE_LOGO } from '../utils/paint-badge'

/** 헤더 높이 + 여유 — 나비가 헤더 밑으로 들어가지 않게 */
const NAV_SPACE = 104

/** 이 진행도까지는 흔들리는 사원증 로고 자리를 따라감 (그 뒤엔 나비가 그 자리에서 날아감) */
const FOLLOW_LOGO_UNTIL = 0.1

/**
 * 나비 점 캔버스를 매 프레임 그림 (스크롤 진행도 · 고른 노드는 ref로 받아 다시 그리기 없이 반영)
 * 돌려준 ref를 캔버스 · 무대 · 장면 글 · 돋보기에 붙임. scene은 셋째 장면 누르기 처리(nodeAt)가 같이 씀
 */
export function useJourneyCanvas(
  progress: RefObject<number>,
  selectedId: RefObject<string>,
  enabled: boolean,
  /** 나비 데이터를 못 불러옴 — 빈 장면 대신 글만 있는 화면으로 바꾸게 알림 */
  onUnavailable: () => void,
  /** 화면 전환 중에는 마지막 프레임을 유지한 채 다시 그리기를 멈춤 */
  paused?: RefObject<boolean>,
) {
  const sceneRef = useRef<JourneyScene>(emptyScene())
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  /** 둘째 장면 글 — 나비는 그 반대쪽 빈 자리에 */
  const page2CopyRef = useRef<HTMLDivElement>(null)
  const loupeRef = useRef<HTMLDivElement>(null)
  /** 첫 장면 3D 사원증 컨테이너 · 카드 위 자리를 화면 자리로 바꿔 주는 api — 나비 점이 SK 로고 자리에서 나옴 */
  const badgeRef = useRef<HTMLDivElement>(null)
  const badgeApiRef = useRef<LanyardApi>(null)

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

    // 사원증 SK 로고가 지금 화면 어디에 있는지 (카드가 흔들려서 매 프레임 다시 잼)
    const updateHeroBox = () => {
      const badge = badgeRef.current
      const api = badgeApiRef.current
      if (!badge || !api) return
      const { u, v, w, h } = BADGE_LOGO
      const center = api.project(u, v)
      const left = api.project(u - w / 2, v)
      const right = api.project(u + w / 2, v)
      const top = api.project(u, v - h / 2)
      const bottom = api.project(u, v + h / 2)
      if (!center || !left || !right || !top || !bottom) return
      const ox = offsetLeftIn(badge, stage)
      const oy = offsetTopIn(badge, stage)
      const halfW = Math.hypot(right.x - left.x, right.y - left.y) / 2
      const halfH = Math.hypot(bottom.x - top.x, bottom.y - top.y) / 2
      scene.heroBox = {
        left: ox + center.x - halfW,
        right: ox + center.x + halfW,
        top: oy + center.y - halfH,
        bottom: oy + center.y + halfH,
      }
    }

    let needsRedraw = false
    const resize = () => {
      needsRedraw = true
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
      const page2Copy = page2CopyRef.current
      updateHeroBox()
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
      if (paused?.current && !needsRedraw) return
      needsRedraw = false
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (progress.current < FOLLOW_LOGO_UNTIL) updateHeroBox()
      const loupe = drawJourney(ctx, scene, {
        tokens,
        now,
        t: (now - start) / 1000,
        p: progress.current,
        selectedId: selectedId.current,
      })
      const loupeEl = loupeRef.current
      if (loupeEl && !loupe) loupeEl.style.opacity = '0'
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
  }, [enabled, paused, progress, selectedId])

  return {
    sceneRef,
    canvasRef,
    stageRef,
    page2CopyRef,
    loupeRef,
    badgeRef,
    badgeApiRef,
  }
}
