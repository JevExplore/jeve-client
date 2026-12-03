import {
  BURST,
  CENTER_NODE_ID,
  KEEP,
  LANDING_EDGES,
  LANDING_NODES,
  NODE_R,
  NODE_R_PRIMARY,
  PAGE2_DOT,
  PAGE2_EDGES,
} from '../constants'
import type { Box, Burst, ButterflyModel, LandingEdge, LandingNode, ScreenPoint } from '../types'
import { burstTiming, fitBounds, makeBurst } from './butterfly'
import { clamp01, lerp, smoothstep } from './math'

/** 캔버스가 쓰는 토큰 값 (Canvas는 CSS 변수를 직접 못 써서 한 번 읽어 둠) */
export interface CanvasTokens {
  ink: string
  inkMuted: string
  paper: string
  font: string
}

export function readCanvasTokens(el: HTMLElement): CanvasTokens {
  const css = getComputedStyle(el)
  const read = (name: string) => css.getPropertyValue(name).trim()
  return {
    ink: read('--text-color-primary'),
    inkMuted: read('--text-color-secondary'),
    paper: read('--background-color-page'),
    font: read('--font-sans'),
  }
}

/** 프레임마다 이어지는 장면 상태 (React 상태가 아니라 ref에 둠) */
export interface JourneyScene {
  model: ButterflyModel | null
  projected: ScreenPoint[]
  bursts: Burst[]
  nextBurstId: number
  nextAutoAt: number
  width: number
  height: number
  /** 첫 장면 · 둘째 장면에서 나비가 들어갈 자리 (글이 없는 쪽) */
  heroBox: Box | null
  /** 첫 장면엔 점 대신 사원증 SK 로고만 — 스크롤하면 로고 자리에서 점이 나와 흩어졌다 둘째 장면 나비로 모임 */
  heroFromLogo: boolean
  p2Box: Box | null
  /** 셋째 장면 고른 노드가 바뀐 순간 (선이 새로 뻗어 나가는 애니메이션 기준) */
  selCur: string
  selPrev: string | null
  selAt: number
}

export const emptyScene = (): JourneyScene => ({
  model: null,
  projected: [],
  bursts: [],
  nextBurstId: 1,
  nextAutoAt: 0,
  width: 1440,
  height: 900,
  heroBox: null,
  heroFromLogo: false,
  p2Box: null,
  selCur: '',
  selPrev: null,
  selAt: 0,
})

interface Frame {
  ctx: CanvasRenderingContext2D
  scene: JourneyScene
  model: ButterflyModel
  tokens: CanvasTokens
  now: number
  /** 시작부터 지난 초 */
  t: number
  /** 스크롤 진행도 0~1 */
  p: number
  selectedId: string
}

/** 진행도에 따른 장면별 진하기 */
function stageAlphas(p: number, fromLogo = false) {
  // 로고에서 시작할 땐 로고가 점으로 풀려 큰 나비로 묶인 뒤 날아오름
  const go = fromLogo ? 0.085 : 0.02
  return {
    migrate: smoothstep(go, 0.28 + go - 0.02, p),
    migrateLin: clamp01((p - go) / 0.26),
    /** 셋째 장면으로 빨려 들어가는 정도 */
    suction: Math.pow(smoothstep(0.64, 0.88, p), 2.05),
    burst: 1 - smoothstep(0.06, 0.2, p),
    /** 로고가 점으로 바뀌는 정도 */
    logoDots: smoothstep(0.008, 0.03, p),
    /** 로고 크기 점이 흩어졌다가 큰 나비로 묶이는 정도 (로고에서 시작할 때만) */
    emerge: fromLogo ? smoothstep(0.012, 0.1, p) : 1,
    page2: smoothstep(0.22, 0.34, p) * (1 - smoothstep(0.66, 0.78, p)),
    page3: smoothstep(0.75, 0.9, p),
  }
}

/** 나비 점 전부를 이 프레임 화면 자리로 (날갯짓 · 첫 장면 → 둘째 장면 비행 · 셋째 장면으로 빨려 듦) */
function projectPoints(f: Frame, heroFit: Fit, p2Fit: Fit, a: ReturnType<typeof stageAlphas>) {
  const { scene, model, t } = f
  const { width: w, height: h } = scene
  const { pts, spanUx: ux, spanUy: uy } = model
  const suction = a.suction
  const p3Scale = Math.min(w * 0.36, h * 0.36)

  // 셋째 장면: 관계망 전체가 천천히 입체로 흔들림
  const yaw =
    -0.08 * (1 - suction) + Math.sin(t * 0.5) * 0.014 + Math.sin(t * 0.21) * 0.06 * suction
  const pitch =
    0.04 * (1 - suction) + Math.cos(t * 0.65) * 0.01 + Math.cos(t * 0.17 + 1) * 0.035 * suction
  const cosY = Math.cos(yaw)
  const sinY = Math.sin(yaw)
  const cosX = Math.cos(pitch)
  const sinX = Math.sin(pitch)
  const focal = 6.2
  // 첫 장면 쉬는 동안: 박자가 조금씩 흔들리는 느린 날갯짓 + 날갯짓에 맞춰 몸이 살짝 뜨고 기울어짐
  const idle = (1 - a.migrate) * (1 - suction)
  const tempo = (t * Math.PI * 2) / 4.6 + 0.5 * Math.sin(t * 0.29)
  const downstroke = 0.5 - 0.5 * Math.cos(tempo - 0.5)
  // 앉아 있는 동안엔 몸이 거의 안 뜸 (날갯짓 때 1px 남짓), 날기 시작하면 천천히 출렁임
  const wobble =
    (Math.sin(t * 0.41) * 3 * (1 - idle) + (1 - 2 * downstroke) * idle) * (1 - suction * 0.55)
  const idleTilt = (0.02 * Math.sin(tempo - 0.9) + 0.012 * Math.sin(t * 0.23)) * idle
  const { bounds } = model
  const halfSpan = Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) / 2 || 1
  // 날아가는 중 흩날리는 정도 (흩어지지 않고 날개 가루처럼)
  const dustAmp = Math.min(w, h) * 0.035 * (1 - suction)
  // 로고에서 풀려나는 동안 흩어지는 정도 (흩어진 이력이 하나로 묶이듯 다시 모임)
  const bloom = Math.sin(Math.PI * a.emerge)
  const bloomAmp = Math.min(w, h) * 0.09 * bloom * bloom
  // 뒤쪽 날개가 아주 조금만 늦게 따라옴 (크면 이륙할 때 나비가 옆으로 늘어나 보임)
  const STAGGER = 0.07
  const FLAPS = 3
  // 첫 장면 자리에서 둘째 장면 자리로 위로 둥글게 날아감
  const ctrlX = (heroFit.ox + p2Fit.ox) / 2
  const ctrlY = Math.min(heroFit.oy, p2Fit.oy) - h * 0.3

  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i]
    const mi = smoothstep(0, 1, (a.migrateLin - pt.delay * STAGGER) / (1 - STAGGER))
    const env = Math.sin(Math.PI * mi)
    const along = pt.x * ux + pt.y * uy
    const across = -pt.x * uy + pt.y * ux
    // 쉬는 동안: 날개가 몸통 선을 축으로 접힘. 날개 끝일수록 반 박자 늦게 따라와 물결치듯
    const lag = 0.6 * (Math.abs(along) / halfSpan)
    const beat = 0.5 - 0.5 * Math.cos(tempo - lag)
    const idleAngle = 0.34 * beat * beat * (3 - 2 * beat) * idle * (1 - mi)
    const fold = Math.max(
      env * 0.62 * (0.5 - 0.5 * Math.cos(Math.PI * 2 * FLAPS * mi)),
      1 - Math.cos(idleAngle),
    )
    const folded = along * (1 - fold)
    let fx = folded * ux - across * uy
    let fy = folded * uy + across * ux
    const fz = pt.z + Math.abs(along) * (fold * 0.9 + Math.sin(idleAngle) * 0.5)

    // 오를 때 머리를 들고 내려올 때 숙임 (쉬는 동안엔 날갯짓에 맞춰 아주 살짝)
    const bank = 0.16 * Math.sin(Math.PI * 2 * mi) * (1 - suction) + idleTilt
    if (bank !== 0) {
      const cb = Math.cos(bank)
      const sb = Math.sin(bank)
      const rx = fx * cb - fy * sb
      fy = fx * sb + fy * cb
      fx = rx
    }

    const x1 = fx * cosY + fz * sinY
    const z1 = -fx * sinY + fz * cosY
    const y2 = fy * cosX - z1 * sinX
    const z2 = fy * sinX + z1 * cosX
    const persp = focal / (focal - z2)

    const q = 1 - mi
    const pathX = q * q * heroFit.ox + 2 * q * mi * ctrlX + mi * mi * p2Fit.ox
    const pathY = q * q * heroFit.oy + 2 * q * mi * ctrlY + mi * mi * p2Fit.oy
    const sci = lerp(lerp(heroFit.scale, p2Fit.scale, mi) * (1 - 0.22 * env), p3Scale, suction)
    const oxi = lerp(pathX, w * 0.5, suction)
    const oyi = lerp(pathY, h * 0.54, suction) + wobble
    const dust = env * env * pt.amp * dustAmp + pt.amp * bloomAmp
    // 점마다 매 프레임 새 객체를 만들지 않고 고쳐 씀 (점 2,800개 × 60프레임)
    const point = (scene.projected[i] ??= { sx: 0, sy: 0, z: 0 })
    // 셋째 장면: 점마다 제 박자로 조금씩 떠다님
    const ph = pt.delay * 40 + pt.amp * 17
    const drift = suction * 4.5
    point.sx = oxi + x1 * sci * persp + pt.dirX * dust + Math.sin(t * 0.52 + ph) * drift
    point.sy = oyi - y2 * sci * persp - pt.dirY * dust + Math.cos(t * 0.41 + ph * 1.3) * drift
    point.z = z2
  }
}

type Fit = ReturnType<typeof fitBounds>

/** 첫 장면: 쉬는 동안 저절로 뻗는 묶음을 만들고, 묶음 선을 그린 뒤 밝게 할 점을 돌려줌 */
function drawBursts(f: Frame, burstAlpha: number) {
  const { ctx, scene, model, now } = f
  const { pts } = model
  const projected = scene.projected
  scene.bursts = scene.bursts.filter((b) => now - b.createdAt < burstTiming(b).total)

  if (
    burstAlpha > 0.99 &&
    now >= scene.nextAutoAt &&
    scene.bursts.filter((b) => b.slow).length < 2
  ) {
    const box = scene.heroBox
    for (let tries = 0; tries < 24; tries++) {
      const i = Math.floor(Math.random() * pts.length)
      const pr = projected[i]
      if (!pr || pts[i].keepRank > KEEP.hero) continue
      if (
        box &&
        (pr.sx < box.left + 40 ||
          pr.sx > box.right - 40 ||
          pr.sy < box.top + 40 ||
          pr.sy > box.bottom - 40)
      )
        continue
      const burst = makeBurst(pts, projected, i, scene.nextBurstId++, true)
      if (burst) scene.bursts.push(burst)
      break
    }
    scene.nextAutoAt = now + BURST.autoEvery + (Math.random() - 0.5) * 1200
  }

  const lit = new Map<number, number>()
  if (burstAlpha <= 0.01) return lit
  for (const burst of scene.bursts) {
    const tm = burstTiming(burst)
    const age = now - burst.createdAt
    const drawEnd = tm.draw + tm.stagger * Math.max(0, burst.targets.length - 1)
    let alpha = 1
    if (age > drawEnd + tm.hold) {
      const fp = Math.min(1, (age - drawEnd - tm.hold) / tm.fade)
      alpha = 1 - fp * fp
    }
    alpha *= burstAlpha
    if (alpha <= 0.005) continue
    const origin = projected[burst.originIdx]
    const originPt = pts[burst.originIdx]
    if (!origin || !originPt) continue
    lit.set(burst.originIdx, Math.max(lit.get(burst.originIdx) ?? 0, alpha))

    ctx.save()
    burst.targets.forEach((tIdx, j) => {
      const target = projected[tIdx]
      const tPt = pts[tIdx]
      if (!target || !tPt) return
      const lineAge = age - j * tm.stagger
      if (lineAge <= 0) return
      const raw = Math.min(1, lineAge / tm.draw)
      const eased = burst.slow ? raw * raw * (3 - 2 * raw) : 1 - Math.pow(1 - raw, 3)
      const grad = ctx.createLinearGradient(origin.sx, origin.sy, target.sx, target.sy)
      grad.addColorStop(0, `rgb(${originPt.r}, ${originPt.g}, ${originPt.b})`)
      grad.addColorStop(1, `rgb(${tPt.r}, ${tPt.g}, ${tPt.b})`)
      ctx.strokeStyle = grad
      ctx.lineCap = 'round'
      ctx.lineWidth = 1.9
      ctx.globalAlpha = alpha * 0.94
      ctx.beginPath()
      ctx.moveTo(origin.sx, origin.sy)
      ctx.lineTo(
        origin.sx + (target.sx - origin.sx) * eased,
        origin.sy + (target.sy - origin.sy) * eased,
      )
      ctx.stroke()
      if (eased > 0.72) {
        lit.set(tIdx, Math.max(lit.get(tIdx) ?? 0, alpha * smoothstep(0.72, 1, eased)))
      }
    })
    ctx.restore()
  }
  return lit
}

/** 둘째 장면 관계는 가운데 인물에서 바깥으로 뻗게 (두 번째 고리는 바깥 노드 쪽에서) */
const orient = (edge: LandingEdge) =>
  edge.from === CENTER_NODE_ID ? [edge.from, edge.to] : [edge.to, edge.from]

/** 둘째 장면 관계가 하나씩 차례로 자라는 정도 */
const edgeGrow = (k: number, p: number) => smoothstep(0.215 + k * 0.032, 0.3 + k * 0.032, p)

const dotGradient = (
  ctx: CanvasRenderingContext2D,
  a: ScreenPoint,
  b: ScreenPoint,
  pa: { r: number; g: number; b: number },
  pb: { r: number; g: number; b: number },
) => {
  const grad = ctx.createLinearGradient(a.sx, a.sy, b.sx, b.sy)
  grad.addColorStop(0, `rgba(${pa.r}, ${pa.g}, ${pa.b}, 0.85)`)
  grad.addColorStop(1, `rgba(${pb.r}, ${pb.g}, ${pb.b}, 0.85)`)
  return grad
}

/** 둘째 장면 관계선 — 두 점 색으로 자라나고, 다 자라면 작은 빛이 바깥으로 흘러감 */
function drawPage2Edges(f: Frame, alpha: number) {
  const { ctx, scene, model, t, p } = f
  PAGE2_EDGES.forEach((edge, k) => {
    const [rootId, tipId] = orient(edge)
    const aIdx = model.nodePointP2[rootId]
    const bIdx = model.nodePointP2[tipId]
    const a = scene.projected[aIdx]
    const b = scene.projected[bIdx]
    const pa = model.pts[aIdx]
    const pb = model.pts[bIdx]
    if (!a || !b || !pa || !pb) return
    const g = edgeGrow(k, p)
    if (g <= 0.001) return
    const at = (u: number) => ({ x: lerp(a.sx, b.sx, u), y: lerp(a.sy, b.sy, u) })

    ctx.save()
    ctx.strokeStyle = dotGradient(ctx, a, b, pa, pb)
    ctx.lineWidth = 1.85
    ctx.globalAlpha = alpha * 0.92
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(a.sx, a.sy)
    const end = at(g)
    ctx.lineTo(end.x, end.y)
    ctx.stroke()
    if (g > 0.98) {
      const u = (t * 0.38 + k * 0.37) % 1
      const sp = at(u)
      const fade = Math.sin(Math.PI * u)
      ctx.fillStyle = `rgb(${pb.r}, ${pb.g}, ${pb.b})`
      ctx.globalAlpha = alpha * 0.22 * fade
      ctx.beginPath()
      ctx.arc(sp.x, sp.y, 7, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = alpha * 0.95 * fade
      ctx.beginPath()
      ctx.arc(sp.x, sp.y, 2.6, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  })
}

const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3)

/** 셋째 장면 고른 노드 바뀜 — 선이 고른 노드에서 차례로 뻗어 나가는 정도 · 노드가 밝아지는 정도 */
interface NetworkReveal {
  /** 고른 노드에서 뻗는 선마다 자란 정도 (0~1) */
  grow: Map<LandingEdge, number>
  /** 노드마다 진하기 (이어진 노드 1, 나머지 0.38) */
  emphasis: Map<string, number>
  /** 이전에 고른 노드 선이 사라지는 정도 (1 → 0) */
  prevFade: number
  since: number
}

const EDGE_STAGGER = 110
const EDGE_GROW = 620
const linkedTo = (id: string | null) => {
  const set = new Set<string>()
  if (!id) return set
  set.add(id)
  for (const e of LANDING_EDGES) {
    if (e.from === id || e.to === id) {
      set.add(e.from)
      set.add(e.to)
    }
  }
  return set
}

function networkReveal(scene: JourneyScene, selectedId: string, now: number): NetworkReveal {
  const since = now - scene.selAt
  const grow = new Map<LandingEdge, number>()
  const arrive = new Map<string, number>()
  let i = 0
  for (const e of LANDING_EDGES) {
    if (e.from !== selectedId && e.to !== selectedId) continue
    const g = easeOut((since - i * EDGE_STAGGER) / EDGE_GROW)
    grow.set(e, g)
    arrive.set(e.from === selectedId ? e.to : e.from, g)
    i++
  }
  const now1 = linkedTo(selectedId)
  const before = linkedTo(scene.selPrev)
  const emphasis = new Map<string, number>()
  for (const node of LANDING_NODES) {
    const to = now1.has(node.id) ? 1 : 0.38
    const from = scene.selPrev ? (before.has(node.id) ? 1 : 0.38) : 0.38
    const k =
      node.id === selectedId ? easeOut(since / 260) : (arrive.get(node.id) ?? easeOut(since / 480))
    emphasis.set(node.id, lerp(from, to, k))
  }
  return { grow, emphasis, prevFade: scene.selPrev ? 1 - easeOut(since / 460) : 0, since }
}

/**
 * 셋째 장면 관계선
 * 옅은 선 전부 + 그 위로 가끔 흐르는 작은 빛 · 이전에 고른 선은 서서히 사라지고
 * 새로 고른 노드에서 선이 하나씩 뻗어 나감 (끝에 빛나는 머리) · 다 뻗으면 빛이 고른 노드에서 바깥으로 흐름
 */
function drawNetworkEdges(f: Frame, alpha: number, reveal: NetworkReveal) {
  const { ctx, scene, model, tokens, selectedId, t } = f
  const ends = (edge: LandingEdge, rootId: string) => {
    const rootIdx = model.nodePoint[rootId]
    const tipIdx = model.nodePoint[edge.from === rootId ? edge.to : edge.from]
    const a = scene.projected[rootIdx]
    const b = scene.projected[tipIdx]
    const pa = model.pts[rootIdx]
    const pb = model.pts[tipIdx]
    return a && b && pa && pb ? { a, b, pa, pb } : null
  }
  const dot = (x: number, y: number, r: number, color: string, a: number) => {
    ctx.globalAlpha = a
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.save()
  ctx.lineCap = 'round'

  // 옅은 선 전부 + 흐르는 작은 빛 (선마다 박자 다르게, 쉬는 틈 있게)
  LANDING_EDGES.forEach((edge, k) => {
    const e = ends(edge, edge.from)
    if (!e) return
    ctx.strokeStyle = tokens.ink
    ctx.lineWidth = 1
    ctx.globalAlpha = alpha * 0.14
    ctx.beginPath()
    ctx.moveTo(e.a.sx, e.a.sy)
    ctx.lineTo(e.b.sx, e.b.sy)
    ctx.stroke()
    const cycle = (t * 0.16 + k * 0.618) % 1.6
    if (cycle < 1) {
      const u = k % 2 ? cycle : 1 - cycle
      const fade = Math.sin(Math.PI * cycle)
      dot(lerp(e.a.sx, e.b.sx, u), lerp(e.a.sy, e.b.sy, u), 1.8, tokens.ink, alpha * 0.32 * fade)
    }
  })

  // 이전에 고른 노드의 선 — 색이 빠지며 사라짐
  if (reveal.prevFade > 0.01 && scene.selPrev) {
    for (const edge of LANDING_EDGES) {
      if (edge.from !== scene.selPrev && edge.to !== scene.selPrev) continue
      if (reveal.grow.has(edge)) continue
      const e = ends(edge, scene.selPrev)
      if (!e) continue
      ctx.strokeStyle = dotGradient(ctx, e.a, e.b, e.pa, e.pb)
      ctx.lineWidth = 1.85
      ctx.globalAlpha = alpha * 0.92 * reveal.prevFade
      ctx.beginPath()
      ctx.moveTo(e.a.sx, e.a.sy)
      ctx.lineTo(e.b.sx, e.b.sy)
      ctx.stroke()
    }
  }

  // 새로 고른 노드의 선 — 고른 노드에서 바깥으로 뻗어 나감
  let k = 0
  for (const [edge, g] of reveal.grow) {
    k++
    if (g <= 0.001) continue
    const e = ends(edge, selectedId)
    if (!e) continue
    const x = lerp(e.a.sx, e.b.sx, g)
    const y = lerp(e.a.sy, e.b.sy, g)
    ctx.strokeStyle = dotGradient(ctx, e.a, e.b, e.pa, e.pb)
    ctx.lineWidth = 1.85 + 0.9 * Math.sin(Math.PI * g)
    ctx.globalAlpha = alpha * 0.92
    ctx.beginPath()
    ctx.moveTo(e.a.sx, e.a.sy)
    ctx.lineTo(x, y)
    ctx.stroke()
    const tipColor = `rgb(${e.pb.r}, ${e.pb.g}, ${e.pb.b})`
    if (g < 0.995) {
      // 뻗어 나가는 끝 — 빛나는 머리
      dot(x, y, 8, tipColor, alpha * 0.2)
      dot(x, y, 3, tipColor, alpha * 0.95)
    } else {
      // 다 뻗은 뒤: 고른 노드에서 바깥으로 빛이 흘러감
      const u = ((reveal.since - EDGE_GROW) / 1000) * 0.42 + k * 0.29
      const w = u - Math.floor(u)
      const fade = Math.sin(Math.PI * w)
      const px = lerp(e.a.sx, e.b.sx, w)
      const py = lerp(e.a.sy, e.b.sy, w)
      dot(px, py, 7, tipColor, alpha * 0.18 * fade)
      dot(px, py, 2.6, tipColor, alpha * 0.9 * fade)
    }
  }
  ctx.restore()
}

/** 고른 노드 — 누른 순간 물결이 한 번 크게 퍼지고, 그 뒤엔 은은하게 숨 쉬듯 */
function drawSelectionRipple(f: Frame, alpha: number, since: number) {
  const { ctx, scene, model, selectedId } = f
  const idx = model.nodePoint[selectedId]
  const pr = scene.projected[idx]
  const pt = model.pts[idx]
  if (!pr || !pt) return
  const ring = (r: number, a: number, width: number) => {
    if (a <= 0.005) return
    ctx.globalAlpha = a
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(pr.sx, pr.sy, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.save()
  ctx.strokeStyle = `rgb(${pt.r}, ${pt.g}, ${pt.b})`
  const pop = clamp01(since / 900)
  ring(10 + 44 * easeOut(pop), alpha * 0.55 * (1 - pop), 2)
  const breath = ((since + 1600) / 2600) % 1
  ring(10 + 22 * breath, alpha * 0.28 * (1 - breath) * smoothstep(600, 1400, since), 1.4)
  ctx.restore()
}

interface DotLook {
  baseR: number
  baseAlpha: number
  keep: number
}

/**
 * 나비 점 전부 — 평범한 점은 이미 그린 선 뒤로(destination-over) 깔아서 빽빽한 점이 선을 가리지 않게,
 * 밝힌 점 · 노드 점은 그 위에. 밝힌 점은 자기 색으로 옅은 테두리
 */
function drawDots(
  f: Frame,
  look: DotLook,
  lit: Map<number, number>,
  semantic: Map<number, { alpha: number; primary: boolean }>,
) {
  const { ctx, scene, model } = f
  const { width: w, height: h, projected } = scene
  const fadeEdge = 0.035
  for (let pass = 0; pass < 2; pass++) {
    ctx.globalCompositeOperation = pass === 0 ? 'destination-over' : 'source-over'
    for (let i = 0; i < model.pts.length; i++) {
      const pt = model.pts[i]
      const pr = projected[i]
      const boosted = lit.has(i) || semantic.has(i)
      if (boosted !== (pass === 1)) continue
      if (pt.keepRank > look.keep + fadeEdge) continue
      const rankFade = pt.keepRank <= look.keep ? 1 : 1 - (pt.keepRank - look.keep) / fadeEdge
      const heroBoost = lit.get(i) ?? 0
      const sem = semantic.get(i)

      let a = look.baseAlpha * rankFade
      let r = Math.max(1.6, look.baseR * (0.86 + (pr.z + 0.6) * 0.14))
      if (heroBoost > 0) {
        a = Math.max(a, heroBoost)
        r += 2.4 * heroBoost
      }
      if (sem) {
        a = Math.max(a, sem.alpha)
        const nodeR = Math.max(r, sem.primary ? NODE_R_PRIMARY : NODE_R) + (sem.primary ? 3.8 : 1.8)
        r = lerp(r, nodeR, sem.alpha)
      }
      if (a <= 0.01 || pr.sx < -24 || pr.sx > w + 24 || pr.sy < -24 || pr.sy > h + 24) continue

      const ring = (alpha: number, extra: number) => {
        ctx.fillStyle = `rgba(${pt.r}, ${pt.g}, ${pt.b}, ${alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(pr.sx, pr.sy, r + extra, 0, Math.PI * 2)
        ctx.fill()
      }
      if (heroBoost > 0.05) ring(heroBoost * 0.24, 5.5)
      if (sem && sem.alpha > 0.05)
        ring(sem.alpha * (sem.primary ? 0.24 : 0.16), sem.primary ? 8 : 5)
      ring(a, 0)
    }
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** 바탕색 테두리를 두른 글자 (선 · 점 위에서도 읽히게) */
function haloText(
  f: Frame,
  text: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'center',
  baseline: CanvasTextBaseline = 'middle',
) {
  const { ctx, tokens } = f
  ctx.font = font
  ctx.textAlign = align
  ctx.textBaseline = baseline
  ctx.lineJoin = 'round'
  ctx.strokeStyle = tokens.paper
  ctx.lineWidth = 4.5
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
}

/** 노드 점 반지름 (이름은 이 아래에) */
const labelDotR = (baseR: number, primary: boolean) =>
  Math.max(baseR, primary ? NODE_R_PRIMARY : NODE_R) + (primary ? 3.8 : 1.8)

const nameFont = (font: string, primary: boolean) => `700 ${primary ? 19 : 18}px ${font}`
const subFont = (font: string) => `500 14px ${font}`
const reasonFont = (font: string) => `600 14.5px ${font}`

interface Rect {
  left: number
  right: number
  top: number
  bottom: number
}

/** 두 자리가 겹치는 넓이 (안 겹치면 0) */
const overlapArea = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))

/** 가운데 정렬 글자 한 줄이 차지하는 자리 (바탕색 테두리 포함) */
function textRect(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: string,
  x: number,
  top: number,
  size: number,
): Rect {
  ctx.font = font
  const half = ctx.measureText(text).width / 2 + 3
  return { left: x - half, right: x + half, top: top - 3, bottom: top + size * 1.25 + 3 }
}

/** 노드 이름 두 줄 (점 아래, above면 점 위) */
function drawNodeLabel(
  f: Frame,
  node: LandingNode,
  pointIdx: number | undefined,
  alpha: number,
  primary: boolean,
  sub: string,
  baseR: number,
  above = false,
) {
  const pr = pointIdx === undefined ? undefined : f.scene.projected[pointIdx]
  if (!pr) return
  const dotR = labelDotR(baseR, primary)
  const { ctx, tokens } = f
  ctx.save()
  ctx.globalAlpha = alpha
  const nameY = above ? pr.sy - dotR - 53 : pr.sy + dotR + 8
  const subY = above ? pr.sy - dotR - 29 : pr.sy + dotR + 32
  haloText(f, node.label, pr.sx, nameY, nameFont(tokens.font, primary), tokens.ink, 'center', 'top')
  haloText(f, sub, pr.sx, subY, subFont(tokens.font), tokens.inkMuted, 'center', 'top')
  ctx.restore()
}

/** 둘째 장면 관계 근거 — 선을 가로지르거나 노드 이름에 겹치지 않게 방향마다 자리를 다르게 */
function drawPage2Reasons(f: Frame, alpha: number, p2Scale: number) {
  const { ctx, scene, model, p, tokens } = f
  PAGE2_EDGES.forEach((edge, k) => {
    const [rootId, tipId] = orient(edge)
    const a = scene.projected[model.nodePointP2[rootId]]
    const b = scene.projected[model.nodePointP2[tipId]]
    if (!a || !b) return
    const fromCenter = edge.from === CENTER_NODE_ID
    const u = fromCenter ? 0.6 : 0.42
    const pp = { x: lerp(a.sx, b.sx, u), y: lerp(a.sy, b.sy, u) }
    const L = Math.hypot(b.sx - a.sx, b.sy - a.sy) || 1
    const ux = (b.sx - a.sx) / L
    const uy = (b.sy - a.sy) / L
    const steep = Math.abs(b.sx - a.sx) / L < 0.6
    const rim = 118 * Math.min(1, Math.max(0.68, p2Scale / 290))
    // 가파른 선: 선 왼쪽 · 가운데에서 오른쪽으로: 돋보기 테 바로 밖에서 시작 ·
    // 가운데에서 왼쪽으로: 왼쪽 아래 · 두 번째 고리: 선 위 가운데
    let align: CanvasTextAlign = 'center'
    let tx = pp.x
    let ty = pp.y - 16
    if (steep) {
      align = 'right'
      tx = pp.x - 10
      ty = pp.y
    } else if (fromCenter && ux > 0) {
      align = 'left'
      tx = a.sx + ux * rim
      ty = a.sy + uy * rim - 20
    } else if (fromCenter) {
      align = 'right'
      tx = pp.x - 6
      ty = pp.y + 19
    }
    const ra = alpha * smoothstep(0.75, 1, edgeGrow(k, p))
    if (ra <= 0.01) return
    ctx.save()
    ctx.globalAlpha = ra
    haloText(f, edge.reason, tx, ty, reasonFont(tokens.font), tokens.inkMuted, align)
    ctx.restore()
  })
}

/** 둘째 장면 노드 이름 — 위로 올라가는 선 끝의 바깥 노드는 이름을 점 위에 */
function drawPage2Labels(f: Frame, alpha: number, baseR: number) {
  const { scene, model } = f
  for (const node of LANDING_NODES) {
    if (!node.inPage2) continue
    const parent = PAGE2_EDGES.find((e) => e.from !== CENTER_NODE_ID && e.from === node.id)
    let above = false
    if (parent) {
      const me = scene.projected[model.nodePointP2[node.id]]
      const up = scene.projected[model.nodePointP2[parent.to]]
      above = !!me && !!up && up.sy > me.sy + 24
    }
    drawNodeLabel(
      f,
      node,
      model.nodePointP2[node.id],
      alpha,
      node.id === CENTER_NODE_ID,
      node.page2Sub ?? node.sub,
      baseR,
      above,
    )
  }
}

/** 관계 근거를 놓아 볼 자리 — 선 위 비율 · 선에서 위아래로 띄우는 거리 (가운데 아래부터) */
const REASON_SPOTS = [14, -14, 32, -32, 50, -50, 68, -68].flatMap((dy) =>
  [0.5, 0.42, 0.58, 0.34, 0.66].map((at) => ({ at, dy })),
)

/**
 * 셋째 장면 — 고른 노드와 이어진 관계 근거 · 노드 이름 (안 이어진 노드는 흐리게)
 * 근거는 노드 이름 · 아래 줄과 앞서 놓은 근거를 피해 선 근처 빈자리에 (없으면 선 가운데 아래)
 */
function drawNetworkLabels(f: Frame, alpha: number, baseR: number, reveal: NetworkReveal) {
  const { ctx, scene, model, tokens, selectedId } = f
  const taken: Rect[] = []
  for (const node of LANDING_NODES) {
    const pr = scene.projected[model.nodePoint[node.id]]
    if (!pr) continue
    const primary = node.id === selectedId
    const dotR = labelDotR(baseR, primary)
    taken.push(
      { left: pr.sx - dotR, right: pr.sx + dotR, top: pr.sy - dotR, bottom: pr.sy + dotR },
      textRect(ctx, node.label, nameFont(tokens.font, primary), pr.sx, pr.sy + dotR + 8, 19),
      textRect(ctx, node.sub, subFont(tokens.font), pr.sx, pr.sy + dotR + 32, 14),
    )
  }
  const font = reasonFont(tokens.font)
  for (const edge of LANDING_EDGES) {
    if (edge.from !== selectedId && edge.to !== selectedId) continue
    // 근거 글은 선이 거의 다 뻗었을 때 나타남
    const shown = smoothstep(0.55, 1, reveal.grow.get(edge) ?? 1)
    if (shown <= 0.01) continue
    const a = scene.projected[model.nodePoint[edge.from]]
    const b = scene.projected[model.nodePoint[edge.to]]
    if (!a || !b) continue
    // 글자 폭은 한 번만 재고 후보 자리마다 옮겨 봄
    const box = textRect(ctx, edge.reason, font, 0, -9, 14.5)
    const spotAt = ({ at, dy }: (typeof REASON_SPOTS)[number]) => {
      const x = lerp(a.sx, b.sx, at)
      const y = lerp(a.sy, b.sy, at) + dy
      return {
        x,
        y,
        rect: {
          left: box.left + x,
          right: box.right + x,
          top: box.top + y,
          bottom: box.bottom + y,
        },
      }
    }
    // 빈자리가 없으면 가장 덜 겹치는 자리
    let spot = spotAt(REASON_SPOTS[0])
    let least = Infinity
    for (const at of REASON_SPOTS) {
      const candidate = spotAt(at)
      const covered = taken.reduce((sum, r) => sum + overlapArea(r, candidate.rect), 0)
      if (covered < least) {
        least = covered
        spot = candidate
      }
      if (covered === 0) break
    }
    taken.push(spot.rect)
    ctx.save()
    ctx.globalAlpha = alpha * shown
    haloText(f, edge.reason, spot.x, spot.y + (1 - shown) * 6, font, tokens.inkMuted)
    ctx.restore()
  }
  for (const node of LANDING_NODES) {
    drawNodeLabel(
      f,
      node,
      model.nodePoint[node.id],
      alpha * (reveal.emphasis.get(node.id) ?? 0.38),
      node.id === selectedId,
      node.sub,
      baseR,
    )
  }
}

/** 돋보기를 가운데 인물 점에 맞춘 위치 · 크기 (둘째 장면에 나타나 셋째 장면으로 빨려 듦) */
function loupePlacement(f: Frame, p2Scale: number) {
  const pr = f.scene.projected[f.model.nodePoint[CENTER_NODE_ID]]
  if (!pr) return null
  const p = f.p
  const entry = smoothstep(0.38, 0.56, p)
  const ease = 1 - Math.pow(1 - entry, 3)
  const dive = Math.pow(smoothstep(0.64, 0.87, p), 2.25)
  // 좁은 창에서는 나비와 같이 작게 (노드 이름을 덮지 않게)
  const lensK = Math.min(1, Math.max(0.68, p2Scale / 290))
  return {
    opacity: smoothstep(0.37, 0.46, p) * (1 - smoothstep(0.81, 0.9, p)),
    x: pr.sx + (1 - ease) * 235 - 120,
    y: pr.sy + (1 - ease) * 145 - Math.sin(ease * Math.PI) * 32 - 120,
    scale: (0.56 + 0.44 * ease) * lensK + dive * 8.4,
    rotate: (1 - ease) * 26 - dive * 10,
  }
}

export type LoupePlacement = NonNullable<ReturnType<typeof loupePlacement>>

/** 한 프레임 그리기. 돋보기 자리를 돌려줌 (나비가 아직 안 불러졌으면 null) */
export function drawJourney(
  ctx: CanvasRenderingContext2D,
  scene: JourneyScene,
  opts: Omit<Frame, 'ctx' | 'scene' | 'model'>,
): LoupePlacement | null {
  const model = scene.model
  const { width: w, height: h } = scene
  ctx.clearRect(0, 0, w, h)
  if (!model) return null
  const f: Frame = { ctx, scene, model, ...opts }
  const a = stageAlphas(opts.p, scene.heroFromLogo)

  // 첫 장면은 글 왼쪽, 둘째 장면은 글 오른쪽에 나비 전체가 들어가게
  const p2Fit = scene.p2Box
    ? fitBounds(model.bounds, scene.p2Box)
    : { scale: Math.min(w * 0.19, h * 0.37), ox: w * 0.72, oy: h * 0.54 }
  let heroFit = scene.heroBox
    ? fitBounds(model.bounds, scene.heroBox, 1.06, scene.heroFromLogo ? 0 : 40)
    : { scale: Math.min(w * 0.21, h * 0.34), ox: w * 0.275, oy: h * 0.5 }
  if (scene.heroFromLogo) {
    // 로고 크기에서 사원증 위로 떠오르며 큰 나비로 자람 → 거기서 원래처럼 둘째 장면으로 날아감
    const e = a.emerge
    const grown = 1 - Math.pow(1 - e, 3)
    heroFit = {
      scale: lerp(heroFit.scale, p2Fit.scale * 0.62, grown),
      ox: lerp(heroFit.ox, heroFit.ox + w * 0.06, e),
      oy: lerp(heroFit.oy, Math.max(h * 0.3, heroFit.oy - h * 0.1), e),
    }
  }

  const look: DotLook = {
    keep: lerp(lerp(KEEP.hero, KEEP.page2, a.migrate), KEEP.page3, a.suction),
    baseR: lerp(lerp(2.25, PAGE2_DOT.radius, a.migrate), 6.0, a.suction),
    baseAlpha:
      lerp(lerp(0.92, PAGE2_DOT.alpha, a.migrate), 0.24, a.suction) *
      (scene.heroFromLogo ? a.logoDots : 1),
  }

  projectPoints(f, heroFit, p2Fit, a)

  // 1. 선을 먼저 (점이 선 위에)
  const lit = drawBursts(f, scene.heroFromLogo ? 0 : a.burst)
  if (a.page2 > 0.01) drawPage2Edges(f, a.page2)
  // 셋째 장면 고른 노드가 바뀌면 그 순간부터 선이 새로 뻗음 (셋째 장면이 나타날 때도 처음부터)
  if (scene.selCur !== opts.selectedId) {
    scene.selPrev = scene.selCur || null
    scene.selCur = opts.selectedId
    scene.selAt = opts.now
  }
  if (a.page3 < 0.05) {
    scene.selPrev = null
    scene.selAt = opts.now
  }
  const reveal = networkReveal(scene, opts.selectedId, opts.now)
  if (a.page3 > 0.01) drawNetworkEdges(f, a.page3, reveal)

  // 2. 점 — 장면에 나오는 노드 점은 크게
  const semantic = new Map<number, { alpha: number; primary: boolean }>()
  if (a.page2 > 0.01) {
    for (const node of LANDING_NODES) {
      const idx = model.nodePointP2[node.id]
      if (node.inPage2 && idx !== undefined) {
        semantic.set(idx, { alpha: a.page2, primary: node.id === CENTER_NODE_ID })
      }
    }
  }
  if (a.page3 > 0.01) {
    for (const node of LANDING_NODES) {
      const idx = model.nodePoint[node.id]
      if (idx === undefined) continue
      semantic.set(idx, {
        alpha: a.page3 * (reveal.emphasis.get(node.id) ?? 0.38),
        primary: node.id === opts.selectedId,
      })
    }
  }
  drawDots(f, look, lit, semantic)

  // 3. 글자
  if (a.page2 > 0.01) {
    drawPage2Reasons(f, a.page2, p2Fit.scale)
    drawPage2Labels(f, a.page2, look.baseR)
  }
  if (a.page3 > 0.01) {
    drawSelectionRipple(f, a.page3, reveal.since)
    drawNetworkLabels(f, a.page3, look.baseR, reveal)
  }

  return loupePlacement(f, p2Fit.scale)
}

/** 누른 자리에서 가장 가까운 노드 (셋째 장면) */
export function nodeAt(scene: JourneyScene, x: number, y: number) {
  const model = scene.model
  if (!model) return null
  let best: string | null = null
  let bestD2 = 36 * 36
  for (const node of LANDING_NODES) {
    const pr = scene.projected[model.nodePoint[node.id]]
    if (!pr) continue
    const d2 = (pr.sx - x) ** 2 + (pr.sy - y) ** 2
    if (d2 < bestD2) {
      bestD2 = d2
      best = node.id
    }
  }
  return best
}

/** 누른 자리 가까이(56px)의 나비 점에서 묶음 선을 뻗음 (첫 장면). 저절로 뻗기는 잠깐 쉼 */
export function burstAt(scene: JourneyScene, x: number, y: number) {
  const model = scene.model
  if (!model) return
  let best = -1
  let bestD2 = 56 * 56
  scene.projected.forEach((pr, i) => {
    if (model.pts[i].keepRank > KEEP.hero) return
    const d2 = (pr.sx - x) ** 2 + (pr.sy - y) ** 2
    if (d2 < bestD2) {
      bestD2 = d2
      best = i
    }
  })
  if (best < 0) return
  const burst = makeBurst(model.pts, scene.projected, best, scene.nextBurstId++, false)
  if (!burst) return
  scene.bursts = [burst]
  scene.nextAutoAt = performance.now() + BURST.autoPauseAfterClick
}
