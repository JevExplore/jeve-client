import type { GuestTransitionTarget } from '@/router/guest-transition-context'
import { PATHS } from '@/router/paths'

/** globals.css 디자인 토큰에서 읽은 물결 전환 색 (하드코딩 금지) */
export interface WaveTokens {
  skRed: string
  red550: string
  orange500: string
  peach25: string
  peach50: string
  peach150: string
  page: string
}

type LayerSpec = 'peach150' | 'brandWaveGrad' | 'loginBgGrad' | 'page'

/** 물결 전환 기본 시간 (ms) · 마지막 겹이 대상 배경으로 녹아드는 시간 (ms) */
export const WAVE_DURATION_MS = 1050
export const WAVE_DISSOLVE_MS = 240

/** 물결 곡선을 이루는 제어 구간 수 */
const NUM_POINTS = 5

/** 피치 · 웨이브 · 피치 조합 (로그인 페이지 실제 색만 사용) */
const LAYERS: Record<'toLogin' | 'toLanding', readonly [LayerSpec, LayerSpec, LayerSpec]> = {
  toLogin: ['peach150', 'brandWaveGrad', 'loginBgGrad'],
  toLanding: ['brandWaveGrad', 'peach150', 'page'],
}

export function readWaveTokens(): WaveTokens {
  const css = getComputedStyle(document.documentElement)
  const read = (name: string) => css.getPropertyValue(name).trim()
  return {
    skRed: read('--color-sk-red'),
    red550: read('--color-red-550'),
    orange500: read('--color-orange-500'),
    peach25: read('--color-peach-25'),
    peach50: read('--color-peach-50'),
    peach150: read('--color-peach-150'),
    page: read('--background-color-page'),
  }
}

const easeCubicInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

const easeLens = (t: number) => 1 - Math.pow(1 - t, 3.2)

function resolveFill(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: LayerSpec,
  tokens: WaveTokens,
): string | CanvasGradient {
  if (spec === 'brandWaveGrad') {
    const grad = ctx.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, tokens.skRed)
    grad.addColorStop(0.6, tokens.red550)
    grad.addColorStop(1, tokens.orange500)
    return grad
  }
  if (spec === 'loginBgGrad') {
    // LoginBackground의 bg-linear-148/srgb from-peach-25 via-peach-50 via-60% to-peach-150과 일치
    const angle = (148 * Math.PI) / 180
    const ux = Math.sin(angle)
    const uy = -Math.cos(angle)
    const halfLength = (Math.abs(w * ux) + Math.abs(h * uy)) / 2
    const dx = ux * halfLength
    const dy = uy * halfLength
    const grad = ctx.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy)
    grad.addColorStop(0, tokens.peach25)
    grad.addColorStop(0.6, tokens.peach50)
    grad.addColorStop(1, tokens.peach150)
    return grad
  }
  if (spec === 'peach150') return tokens.peach150
  return tokens.page
}

export interface WaveTiming {
  layers: readonly [LayerSpec, LayerSpec, LayerSpec]
  pointDelays: number[]
  layerStep: number
  baseDur: number
  /** 3겹 물결이 화면 전체를 덮는 시각 (ms) */
  coverDoneAt: number
}

export function createWaveTiming(target: GuestTransitionTarget): WaveTiming {
  const maxPointDelay = WAVE_DURATION_MS * 0.25
  const pointDelays = Array.from({ length: NUM_POINTS + 1 }, (_, i) => {
    const norm = i / NUM_POINTS
    return (Math.sin(norm * Math.PI * 1.65 + 0.4) * 0.5 + 0.5) * maxPointDelay
  })
  const layerStep = WAVE_DURATION_MS * 0.12
  const coverDoneAt = WAVE_DURATION_MS
  const baseDur = coverDoneAt - layerStep * 2 - Math.max(...pointDelays)
  return {
    layers: target === PATHS.LOGIN ? LAYERS.toLogin : LAYERS.toLanding,
    pointDelays,
    layerStep,
    baseDur,
    coverDoneAt,
  }
}

/** 오른쪽 → 왼쪽으로 3겹 물결 그리기 (Codrops ShapeOverlays 방식) */
export function drawWaveCover(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
  timing: WaveTiming,
  tokens: WaveTokens,
) {
  ctx.clearRect(0, 0, w, h)
  for (let layerIdx = 0; layerIdx < timing.layers.length; layerIdx++) {
    const layerDelay = layerIdx * timing.layerStep
    const pts: number[] = []
    for (let i = 0; i <= NUM_POINTS; i++) {
      const pElapsed = Math.max(0, elapsed - layerDelay - timing.pointDelays[i])
      const progress = Math.min(1, pElapsed / timing.baseDur)
      pts.push(easeCubicInOut(progress))
    }

    ctx.save()
    ctx.fillStyle = resolveFill(ctx, w, h, timing.layers[layerIdx], tokens)
    ctx.beginPath()
    ctx.moveTo(w, 0)
    ctx.lineTo(w * (1 - pts[0]), 0)
    for (let i = 0; i < NUM_POINTS; i++) {
      const y1 = (i / NUM_POINTS) * h
      const y2 = ((i + 1) / NUM_POINTS) * h
      const x1 = w * (1 - pts[i])
      const x2 = w * (1 - pts[i + 1])
      const cpY = (y1 + y2) / 2
      ctx.bezierCurveTo(x1, cpY, x2, cpY, x2, y2)
    }
    ctx.lineTo(w, h)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
}

/** 마지막 겹(대상 화면 배경색과 동일)을 부드럽게 투명화 */
export function drawWaveDissolve(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dissolveProgress: number,
  timing: WaveTiming,
  tokens: WaveTokens,
) {
  ctx.clearRect(0, 0, w, h)
  const alpha = 1 - easeLens(Math.min(1, Math.max(0, dissolveProgress)))
  if (alpha <= 0.005) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = resolveFill(ctx, w, h, timing.layers[2], tokens)
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}
