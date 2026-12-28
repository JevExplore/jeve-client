import skLogoSvg from '@/assets/logos/sk-logo.svg?raw'
import {
  SWALLOW_BODY,
  SWALLOW_SHIFT,
  SWALLOW_TAIL,
  VIEW_BOX_RECT,
  WORDMARK,
} from '@/common/components/Logo/jeve-logo-paths'

import type { Orientation } from '../components/lanyard/Lanyard'

/**
 * 3D 사원증 앞뒤 그림 — 예전 HTML 사원증과 같은 모양을 캔버스에 그림 (Lanyard 카드 면에 붙음)
 * 좌표는 카드 너비 400 기준 단위로 잡고 실제 캔버스 크기에 맞춰 늘림. 색 · 글꼴은 globals.css 토큰에서 읽음
 */

/** 카드 너비 기준 단위 */
const UNIT_W = 400

/** 사원증에 적는 사람 (이름 · 영문 이름 · 역할) */
export interface BadgePerson {
  name: string
  en: string
  roles: readonly string[]
}
const DEFAULT_PERSON: BadgePerson = { name: '홍길동', en: 'HONG Gildong', roles: ['BACKEND'] }

/** 영문 이름의 앞 글자 (HONG Gildong → HG) */
export const badgeInitials = (en: string) =>
  en
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')

/** 사진 · 미니멀 카드의 SK 나비 자리 (카드 앞면 비율 0~1, 오른쪽 위) */
const CORNER_LOGO = { u: 0.875, v: 0.13, w: 0.11, h: 0.062 }

const SKILLS = ['Neo4j', 'GraphDB', 'Spring Boot', 'Kubernetes']

/** SK 로고 파일에서 'SK' 글자(앞 두 조각)를 빼고 나비 날개 조각만 (다시 그리지 않음) */
const SK_PIECES = [...skLogoSvg.matchAll(/<path[^>]*\sd="([^"]+)"[^>]*fill="([^"]+)"/g)].map(
  ([, d, fill]) => ({ d, orange: fill.toUpperCase() === '#F47725' }),
)
const SK_LETTERS = SK_PIECES.slice(0, 2)
const SK_WINGS = SK_PIECES.slice(2)
/** 날개 조각만 담는 viewBox (x, y, 너비, 높이) */
const WINGS_BOX = [13.5, 0, 25, 20] as const

/** 사원증 사진 자리 인물 그림 (100 × 100) — 어깨 · 셔츠 깃 · 목 · 얼굴 · 머리카락 */
const AVATAR = {
  jacket: 'M14 104c2-20 16-31 36-31s34 11 36 31z',
  collar: 'M40 74l10 13 10-13z',
  hair: 'M33 43c0-12 8-19 18-19s17 7 17 17c-5-6-13-8-21-6-6 1-10 4-14 8z',
}

interface BadgeTokens {
  navy: string
  blue: string
  red: string
  orange: string
  orangeDeep: string
  white: string
  navy50: string
  peach50: string
  peach150: string
  skin: string
  hair: string
  primary: string
  secondary: string
  border: string
  muted: string
  ink: string
  plastic: string
  insert: string
  edge: string
  font: string
}

function readTokens(): BadgeTokens {
  const css = getComputedStyle(document.documentElement)
  const read = (name: string) => css.getPropertyValue(name).trim()
  return {
    navy: read('--color-sk-navy'),
    blue: read('--color-sk-blue'),
    red: read('--color-sk-red'),
    orange: read('--color-sk-orange'),
    orangeDeep: read('--color-orange-700'),
    white: read('--color-white'),
    navy50: read('--color-navy-50'),
    peach50: read('--color-peach-50'),
    peach150: read('--color-peach-150'),
    skin: read('--color-orange-100'),
    hair: read('--color-gray-800'),
    primary: read('--text-color-primary'),
    secondary: read('--text-color-secondary'),
    border: read('--border-color-subtle'),
    muted: read('--color-gray-400'),
    ink: read('--color-gray-900'),
    plastic: read('--color-gray-100'),
    insert: read('--color-navy-50'),
    edge: read('--color-gray-300'),
    font: read('--font-sans'),
  }
}

/** 카드에 쓰는 글꼴 굵기를 미리 받아 둠 (안 받으면 첫 그림이 기본 글꼴로 나옴) */
export async function loadBadgeFonts(text = '홍길동') {
  const { font } = readTokens()
  await Promise.all(
    ['500', '600', '700', '800', '900'].map((weight) =>
      document.fonts.load(`${weight} 16px ${font}`, `${text} JevE`).catch(() => []),
    ),
  )
}

/** 캔버스를 카드 단위(너비 400)로 맞춤 */
function toUnits(ctx: CanvasRenderingContext2D, width: number) {
  const k = width / UNIT_W
  ctx.scale(k, k)
}

/** 바탕 위 은은한 점 무늬 */
function dots(ctx: CanvasRenderingContext2D, color: string, w: number, h: number) {
  ctx.save()
  ctx.fillStyle = color
  ctx.globalAlpha = 0.14
  for (let y = 6; y < h; y += 12) {
    for (let x = 6; x < w; x += 12) {
      ctx.beginPath()
      ctx.arc(x, y, 1, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}

/** JevE 로고 (높이 h, 왼쪽 위 x, y) */
function jeveLogo(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, color: string) {
  const [vx, vy, , vh] = VIEW_BOX_RECT
  const k = h / vh
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(k, k)
  ctx.translate(-vx, -vy)
  ctx.fillStyle = color
  ctx.fill(new Path2D(WORDMARK))
  ctx.translate(SWALLOW_SHIFT[0], SWALLOW_SHIFT[1])
  ctx.fill(new Path2D(SWALLOW_BODY))
  ctx.fill(new Path2D(SWALLOW_TAIL))
  ctx.restore()
}

/** 아래 SK 빨강 → 주황 띠 */
function brandStripe(ctx: CanvasRenderingContext2D, t: BadgeTokens, w: number, h: number) {
  const grad = ctx.createLinearGradient(0, 0, w, 0)
  grad.addColorStop(0, t.red)
  grad.addColorStop(1, t.orange)
  ctx.fillStyle = grad
  ctx.fillRect(0, h - 8, w, 8)
}

/** 둥근 네모 */
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/**
 * 앞면 — 위 남색 띠(JevE 로고 · SK 나비 로고) + 사진 + 이름 · 역할 · 기술 · 프로젝트
 * logoAlpha: SK 나비 로고 진하기 (스크롤하면 점으로 바뀌며 사라짐)
 */
export function paintBadgeFront(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  logoAlpha = 1,
) {
  const t = readTokens()
  toUnits(ctx, width)
  const w = UNIT_W
  const h = (height / width) * UNIT_W
  const band = h * 0.34

  ctx.fillStyle = t.white
  ctx.fillRect(0, 0, w, h)

  // 위 남색 띠 + 파란 빛 + 점 무늬
  ctx.fillStyle = t.navy
  ctx.fillRect(0, 0, w, band)
  const glow = ctx.createLinearGradient(0, 0, w, band)
  glow.addColorStop(0, t.navy)
  glow.addColorStop(1, t.blue)
  ctx.save()
  ctx.globalAlpha = 0.25
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, band)
  ctx.restore()
  dots(ctx, t.white, w, band)

  jeveLogo(ctx, 28, 58, 24, t.white)

  // SK 나비 로고 (오른쪽 위)
  if (logoAlpha > 0.01) {
    const [bx, by, bw] = WINGS_BOX
    const lw = CORNER_LOGO.w * w
    const k = lw / bw
    ctx.save()
    ctx.globalAlpha = logoAlpha
    ctx.translate(CORNER_LOGO.u * w - lw / 2, CORNER_LOGO.v * h - (CORNER_LOGO.h * h) / 2)
    ctx.scale(k, k)
    ctx.translate(-bx, -by)
    for (const wing of SK_WINGS) {
      ctx.fillStyle = wing.orange ? t.orange : t.red
      ctx.fill(new Path2D(wing.d))
    }
    ctx.restore()
  }

  // 사진 (띠에 반쯤 걸침)
  const r = 54
  const cx = 28 + r
  const cy = band
  ctx.beginPath()
  ctx.arc(cx, cy, r + 6, 0, Math.PI * 2)
  ctx.fillStyle = t.white
  ctx.fill()
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  const face = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
  face.addColorStop(0, t.peach50)
  face.addColorStop(1, t.peach150)
  ctx.fillStyle = face
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  ctx.translate(cx - r, cy - r)
  ctx.scale((r * 2) / 100, (r * 2) / 100)
  ctx.fillStyle = t.navy
  ctx.fill(new Path2D(AVATAR.jacket))
  ctx.fillStyle = t.white
  ctx.fill(new Path2D(AVATAR.collar))
  ctx.fillStyle = t.skin
  roundRect(ctx, 43, 56, 14, 16, 6)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(50, 44, 17, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = t.hair
  ctx.fill(new Path2D(AVATAR.hair))
  ctx.restore()

  // 이름 · 역할
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'
  let y = cy + r + 22
  ctx.fillStyle = t.primary
  ctx.font = `700 30px ${t.font}`
  ctx.fillText('홍길동', 28, y)
  y += 42
  ctx.fillStyle = t.secondary
  ctx.font = `600 15px ${t.font}`
  ctx.fillText('PL · 백엔드 · 금융 도메인', 28, y)

  // 기술 칩
  y += 34
  let x = 28
  ctx.font = `600 13px ${t.font}`
  for (const skill of SKILLS) {
    const cw = ctx.measureText(skill).width + 24
    if (x + cw > w - 28) {
      x = 28
      y += 38
    }
    ctx.fillStyle = t.navy50
    roundRect(ctx, x, y, cw, 30, 15)
    ctx.fill()
    ctx.fillStyle = t.primary
    ctx.fillText(skill, x + 12, y + 8)
    x += cw + 8
  }

  // 구분선 + 프로젝트
  y += 52
  ctx.fillStyle = t.border
  ctx.fillRect(28, y, w - 56, 1)
  y += 16
  ctx.font = `700 13px ${t.font}`
  ctx.fillStyle = t.primary
  ctx.fillText('JevE 프로젝트', 28, y)
  const strong = ctx.measureText('JevE 프로젝트').width
  ctx.font = `500 13px ${t.font}`
  ctx.fillStyle = t.secondary
  ctx.fillText(' · 2026', 28 + strong, y)
  ctx.fillText('A은행 차세대 시스템 구축 · 2024', 28, y + 22)
  ctx.fillText('표기 3건 → 1건으로 묶음', 28, y + 44)

  brandStripe(ctx, t, w, h)
}

/** 뒷면 — 남색 바탕에 JevE 로고만 */
export function paintBadgeBack(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const t = readTokens()
  toUnits(ctx, width)
  const w = UNIT_W
  const h = (height / width) * UNIT_W
  ctx.fillStyle = t.navy
  ctx.fillRect(0, 0, w, h)
  dots(ctx, t.white, w, h)
  const lh = 44
  const lw = (lh * VIEW_BOX_RECT[2]) / VIEW_BOX_RECT[3]
  jeveLogo(ctx, (w - lw) / 2, h / 2 - lh, lh, t.white)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = t.white
  ctx.globalAlpha = 0.6
  ctx.font = `500 14px ${t.font}`
  ctx.fillText('흩어진 이력을 연결하다', w / 2, h / 2 + 18)
  ctx.globalAlpha = 1
  brandStripe(ctx, t, w, h)
}

/** 가는 선 한 붓 느낌 인물 (100 × 100) — 안경 쓴 개발자 상반신, 얼굴은 선 몇 개로만 */
const LINE_PERSON = [
  // 머리카락 · 가르마
  'M35 35C32 21 43 12 54 13C65 14 71 23 68 35C66 30 62 27 58 26C53 30 45 31 39 28C38 31 36 33 35 35',
  'M51 14C47 18 46 22 47.5 27',
  // 얼굴 윤곽 · 귀
  'M37 33C35 44 38 53 44 58C48 62 54 63 58 60C63 56 66 48 66.5 38',
  'M66.5 38C70.5 37 71.5 44 66 46',
  // 안경 · 코 · 입
  'M40 40.5a5 4.6 0 1 0 10 0a5 4.6 0 1 0 -10 0',
  'M53.5 40.5a5 4.6 0 1 0 10 0a5 4.6 0 1 0 -10 0',
  'M50 40L53.5 40',
  'M63.5 39.5L66.5 38.5',
  'M52.5 43C51.5 46.5 50.5 48.5 52.5 49.5',
  'M47 54C50 55.6 53 55.6 55.5 53.8',
  // 목 · 셔츠 깃 · 어깨 · 단추 줄
  'M46 59L45 68',
  'M57 59.5L58 67',
  'M45 66L39.5 72L49 77L51 70.5',
  'M58 66L63.5 71L54 77L52 70.5',
  'M39.5 72C27 75 16 83 9 104',
  'M63.5 71C76 74 86 83 92 104',
  'M51.5 77L51.5 104',
]

/**
 * 앞면 (미니멀) — 흰 카드 · 가는 선 인물 · 세로로 쓴 큰 이름 · 아주 굵은 영문 직무 · 아래 검은 띠
 * logoAlpha: SK 나비 로고 진하기 (스크롤하면 점으로 바뀌며 사라짐)
 */
export function paintBadgeFrontMinimal(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  logoAlpha = 1,
) {
  const t = readTokens()
  toUnits(ctx, width)
  const w = UNIT_W
  const h = (height / width) * UNIT_W
  const bandTop = h * 0.865
  const ink = t.hair

  ctx.fillStyle = t.white
  ctx.fillRect(0, 0, w, h)

  // 오른쪽 위 SK 나비 로고 (스크롤하면 점으로)
  if (logoAlpha > 0.01) {
    const [bx, by, bw] = WINGS_BOX
    const lw = CORNER_LOGO.w * w
    const k = lw / bw
    ctx.save()
    ctx.globalAlpha = logoAlpha
    ctx.translate(CORNER_LOGO.u * w - lw / 2, CORNER_LOGO.v * h - (CORNER_LOGO.h * h) / 2)
    ctx.scale(k, k)
    ctx.translate(-bx, -by)
    for (const wing of SK_WINGS) {
      ctx.fillStyle = wing.orange ? t.orange : t.red
      ctx.fill(new Path2D(wing.d))
    }
    ctx.restore()
  }

  // 왼쪽 위 세로 이름 — 글자를 바로 세워 한 자씩 아래로
  ctx.save()
  ctx.fillStyle = ink
  ctx.font = `800 44px ${t.font}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ;[...'홍길동'].forEach((char, i) => ctx.fillText(char, 58, 44 + i * 52))
  ctx.restore()

  // 가운데 가는 선 인물 (머리가 카드 가운데)
  const size = 300
  const ox = w / 2 - 156
  const oy = 74
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, w, bandTop - 112)
  ctx.clip()
  ctx.translate(ox, oy)
  ctx.scale(size / 100, size / 100)
  ctx.strokeStyle = ink
  ctx.lineWidth = 0.75
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const d of LINE_PERSON) ctx.stroke(new Path2D(d))
  ctx.restore()

  // 영문 이름 · 아주 굵은 직무 (가운데 정렬)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = ink
  ctx.save()
  ctx.font = `600 13px ${t.font}`
  ctx.letterSpacing = '3px'
  ctx.fillText('HONG GILDONG', w / 2 + 1.5, bandTop - 78)
  ctx.restore()
  ctx.save()
  ctx.font = `900 62px ${t.font}`
  ctx.letterSpacing = '1px'
  ctx.fillText('BACKEND', w / 2 + 0.5, bandTop - 18)
  ctx.restore()
  ctx.textAlign = 'left'

  minimalBand(ctx, t, w, h, bandTop)
}

/** 미니멀 카드 아래 검은 띠 — 왼쪽 JevE 로고, 오른쪽 흐린 SKALA (띠 높이 가운데에 맞춤) */
function minimalBand(
  ctx: CanvasRenderingContext2D,
  t: BadgeTokens,
  w: number,
  h: number,
  bandTop: number,
) {
  const bandMid = (bandTop + h) / 2
  const logoH = 15
  ctx.fillStyle = t.hair
  ctx.fillRect(0, bandTop, w, h - bandTop)
  jeveLogo(ctx, 26, bandMid - logoH / 2, logoH, t.white)
  ctx.save()
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = t.muted
  ctx.font = `600 11px ${t.font}`
  ctx.letterSpacing = '2.4px'
  ctx.fillText('SKALA', w - 26 + 2.4, bandMid + 0.5)
  ctx.restore()
}

/** 뒷면 보유 역량 (그래프의 기술 노드 포함, 한 줄에 들어가게 3개) */
const BACK_SKILLS = ['Spring Boot', 'Kubernetes', 'Neo4j']

/** 뒷면 프로젝트 (그래프에 나오는 프로젝트와 같은 이름) */
const BACK_PROJECTS = [
  { name: 'A은행 차세대 시스템 구축', role: 'PL · 금융', year: '2024' },
  { name: 'B카드 결제 플랫폼', role: '아키텍처 자문 · 카드', year: '2023' },
  { name: 'C보험 클라우드 전환', role: '기술 리뷰 · 보험', year: '2022' },
]

/** 뒷면 (미니멀) — 앞면과 같은 흰 카드 · 보유 역량 칩 · 프로젝트 몇 줄 · 아래 검은 띠 */
export function paintBadgeBackMinimal(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  const t = readTokens()
  toUnits(ctx, width)
  const w = UNIT_W
  const h = (height / width) * UNIT_W
  const bandTop = h * 0.865
  const ink = t.hair
  const left = 32

  ctx.fillStyle = t.white
  ctx.fillRect(0, 0, w, h)

  // 소제목 (작은 영문 + 한글)
  const heading = (y: number, en: string, ko: string) => {
    ctx.save()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = t.muted
    ctx.font = `600 11px ${t.font}`
    ctx.letterSpacing = '2.4px'
    ctx.fillText(en, left, y)
    ctx.letterSpacing = '0px'
    ctx.fillStyle = ink
    ctx.font = `800 22px ${t.font}`
    ctx.fillText(ko, left, y + 30)
    ctx.restore()
  }

  // 이름 줄
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = ink
  ctx.font = `800 15px ${t.font}`
  ctx.fillText('홍길동', left, 72)
  ctx.save()
  ctx.fillStyle = t.muted
  ctx.font = `600 11px ${t.font}`
  ctx.letterSpacing = '2.4px'
  ctx.textAlign = 'right'
  ctx.fillText('BACKEND', w - left + 2.4, 72)
  ctx.restore()
  ctx.fillStyle = ink
  ctx.fillRect(left, 86, w - left * 2, 1.5)

  // 보유 역량 — 테두리만 있는 칩
  heading(128, 'SKILLS', '보유 역량')
  let x = left
  let y = 172
  ctx.font = `600 13px ${t.font}`
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 1.2
  for (const skill of BACK_SKILLS) {
    const cw = ctx.measureText(skill).width + 26
    if (x + cw > w - left) {
      x = left
      y += 40
    }
    roundRect(ctx, x, y, cw, 30, 15)
    ctx.strokeStyle = ink
    ctx.stroke()
    ctx.fillStyle = ink
    ctx.fillText(skill, x + 13, y + 15.5)
    x += cw + 8
  }

  // 프로젝트 — 이름 · 역할, 오른쪽에 연도, 사이 가는 줄
  heading(y + 76, 'PROJECTS', '프로젝트')
  y += 128
  for (const [i, project] of BACK_PROJECTS.entries()) {
    if (i > 0) {
      ctx.fillStyle = t.border
      ctx.fillRect(left, y - 12, w - left * 2, 1)
    }
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    ctx.fillStyle = ink
    ctx.font = `700 15px ${t.font}`
    ctx.fillText(project.name, left, y + 12)
    ctx.fillStyle = t.secondary
    ctx.font = `500 12px ${t.font}`
    ctx.fillText(project.role, left, y + 31)
    ctx.textAlign = 'right'
    ctx.fillStyle = t.muted
    ctx.font = `600 12px ${t.font}`
    ctx.fillText(project.year, w - left, y + 12)
    y += 52
  }

  minimalBand(ctx, t, w, h, bandTop)
}

/* ───────────── 실제 SK 사원증 모양 (좁고 긴 흰 케이스 · 위 덮개 · 안쪽 종이) ───────────── */

/** Lanyard 'tall' 카드 비율 (1.0 × 2.36, 실제 사원증 케이스 사진 비율)과 같은 앞면 높이 */
const SK_FACE_H = (UNIT_W * 2.36) / 1.0
/** 안쪽 종이 자리 (단위 좌표) */
// 아래 케이스 테두리는 옆 테두리만큼 얇게 (실제 사원증처럼 종이가 아래 끝까지)
const SK_INSERT_INSET = 32
const SK_INSERT_TOP = 126
const SK_INSERT = {
  x: SK_INSERT_INSET,
  y: SK_INSERT_TOP,
  w: UNIT_W - SK_INSERT_INSET * 2,
  h: SK_FACE_H - SK_INSERT_TOP - SK_INSERT_INSET,
  r: 14,
}
/** 왼쪽 위 SK 로고 — 로고 전체 높이와 왼쪽 위 자리 (단위 좌표, 원본 로고 30 높이 기준) */
const SK_MARK = { x: 58, y: 159, h: 66 }
const SK_MARK_K = SK_MARK.h / 30
/** 원본 로고(30 높이)에서 '주식회사'가 시작하는 가로 자리 — 'SK' 글자(0~21.5) 오른쪽, 오른쪽 날개 아래 끝(26에서 19.75)에 안 닿는 곳 */
const SK_AFFILIATION_X = 30
/** 이름 폭 — 사원증 가로(UNIT_W)의 절반 */
const NAME_W = UNIT_W * 0.5
/** SK 사원증 앞면의 나비 자리 (카드 앞면 비율 0~1) — 스크롤하면 여기서 나비 점이 나옴 */
const SK_LOGO = {
  u: (SK_MARK.x + (WINGS_BOX[0] + WINGS_BOX[2] / 2) * SK_MARK_K) / UNIT_W,
  v: (SK_MARK.y + (WINGS_BOX[1] + WINGS_BOX[3] / 2) * SK_MARK_K) / SK_FACE_H,
  w: (WINGS_BOX[2] * SK_MARK_K) / UNIT_W,
  h: (WINGS_BOX[3] * SK_MARK_K) / SK_FACE_H,
}

/**
 * 실제 SK 사원증 종이에 크게 들어간 나비 — 받은 로고 그림(1220×944)의 테두리를 그대로 딴 좌표
 * 한 줄로 이어진 띠라 바깥 · 안쪽 테두리를 한 바퀴 돌아 채움
 */
const BIG_WING_PATH =
  'M528 450 Q535 472 533 496 L474 567 C430 563 375 566 332 581 Q320 584 320 573 L288 220 ' +
  'Q287 209 298 210 C420 230 597 340 597 480 C597 510 585 550 568 593 C590 625 605 655 616 688 ' +
  'L877 563 C820 505 720 460 626 450 L620 418 C720 425 860 480 930 563 Q935 573 926 580 ' +
  'L606 734 Q596 737 593 728 C580 685 560 640 531 600 C548 550 565 510 562 470 ' +
  'C555 350 400 270 328 251 L351 540 C390 533 420 530 460 532 Z'
/** 로고 그림에서 왼쪽 위 모서리 · 오른쪽 아래 끝 (그라데이션 방향) */
const BIG_WING_FROM = [288, 210] as const
const BIG_WING_TO = [935, 580] as const
/** 종이 안 자리 (왼쪽 위 모서리 기준) · 크기 — 사진처럼 S자 곡선까지 다 보이고 오른쪽 날개만 살짝 잘림 */
const BIG_WING_AT = { x: 40, y: 336, scale: 0.75 }

/** 흰 플라스틱 케이스 · 위 덮개 · 안쪽 종이 틀을 그리고, 종이 안만 그리게 잘라 둠 (부르기 전에 save, 다 그리고 restore) */
function skHolder(
  ctx: CanvasRenderingContext2D,
  t: BadgeTokens,
  w: number,
  h: number,
  tint = true,
) {
  // 케이스 — 위가 살짝 밝은 흰 플라스틱
  const body = ctx.createLinearGradient(0, 0, 0, h)
  body.addColorStop(0, t.white)
  body.addColorStop(1, t.plastic)
  ctx.fillStyle = body
  ctx.fillRect(0, 0, w, h)
  // 케이스 테두리 — 바깥 회색 선 + 안쪽 흰 선 (모서리가 도드라져 보이게)
  ctx.save()
  roundRect(ctx, 2, 2, w - 4, h - 4, 30)
  ctx.strokeStyle = t.edge
  ctx.lineWidth = 4
  ctx.stroke()
  roundRect(ctx, 7, 7, w - 14, h - 14, 26)
  ctx.strokeStyle = t.white
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.restore()

  // 위 덮개 (끈 고리 구멍이 지나감) — 아래에 옅은 그림자
  const flap = { x: w * 0.23, y: -20, w: w * 0.54, h: 80 }
  ctx.save()
  ctx.shadowColor = t.border
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 4
  roundRect(ctx, flap.x, flap.y, flap.w, flap.h, 12)
  ctx.fillStyle = t.white
  ctx.fill()
  ctx.restore()
  roundRect(ctx, flap.x, flap.y, flap.w, flap.h, 12)
  ctx.strokeStyle = t.border
  ctx.lineWidth = 1.5
  ctx.stroke()

  // 안쪽 종이 — 아주 옅은 푸른 흰색, 테두리 · 위쪽 안 그림자
  const { x, y, w: iw, h: ih, r } = SK_INSERT
  roundRect(ctx, x, y, iw, ih, r)
  ctx.fillStyle = t.white
  ctx.fill()
  if (tint) {
    ctx.globalAlpha = 0.45
    ctx.fillStyle = t.insert
    ctx.fill()
    ctx.globalAlpha = 1
  }
  ctx.clip()
  const shade = ctx.createLinearGradient(0, y, 0, y + 16)
  shade.addColorStop(0, t.border)
  shade.addColorStop(1, 'transparent')
  ctx.fillStyle = shade
  ctx.fillRect(x, y, iw, 16)
  // 빛이 왼쪽 위에서 와서 왼쪽 가장자리에도 아주 옅게
  const side = ctx.createLinearGradient(x, 0, x + 6, 0)
  side.addColorStop(0, t.border)
  side.addColorStop(1, 'transparent')
  ctx.globalAlpha = 0.4
  ctx.fillStyle = side
  ctx.fillRect(x, y, 6, ih)
  ctx.globalAlpha = 1
}

/** 종이 테두리 (안을 다 그린 뒤 덮음) */
function skInsertEdge(ctx: CanvasRenderingContext2D, t: BadgeTokens) {
  const { x, y, w, h, r } = SK_INSERT
  roundRect(ctx, x, y, w, h, r)
  ctx.strokeStyle = t.border
  ctx.lineWidth = 2
  ctx.stroke()
}

/** SK 로고 전체 (글자 + 나비). 나비만 wingAlpha로 흐려짐 */
function skMark(ctx: CanvasRenderingContext2D, t: BadgeTokens, wingAlpha: number) {
  ctx.save()
  ctx.translate(SK_MARK.x, SK_MARK.y)
  ctx.scale(SK_MARK_K, SK_MARK_K)
  ctx.fillStyle = t.red
  for (const piece of SK_LETTERS) ctx.fill(new Path2D(piece.d))
  if (wingAlpha > 0.01) {
    ctx.globalAlpha = wingAlpha
    for (const wing of SK_WINGS) {
      ctx.fillStyle = wing.orange ? t.orange : t.red
      ctx.fill(new Path2D(wing.d))
    }
  }
  ctx.restore()
}

/** 로고 옆 소속 — SK 글자 옆에 주식회사, 그 아래 SKALA (실제 사원증의 "주식회사 / AX" 자리) */
function skAffiliation(ctx: CanvasRenderingContext2D, t: BadgeTokens) {
  // 실제 사원증처럼 'SK' 글자와 같은 줄(아래 끝 맞춤), 나비 오른쪽 날개 끝 바로 아래 — 진한 주황
  const x = SK_MARK.x + SK_AFFILIATION_X * SK_MARK_K
  const baseline = SK_MARK.y + SK_MARK.h
  ctx.save()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = t.orangeDeep
  ctx.font = `700 30px ${t.font}`
  ctx.fillText('주식회사', x, baseline)
  ctx.font = `800 18px ${t.font}`
  ctx.letterSpacing = '3px'
  ctx.fillText('SKALA', x + 1, baseline + 26)
  ctx.restore()
}

/** 글자 크기 size로 그렸을 때 maxW를 넘으면 들어오게 줄인 크기 (font의 %s 자리에 크기) */
/** text가 width 폭이 되는 글자 크기 (font의 %s 자리에 크기) */
function sizeForWidth(ctx: CanvasRenderingContext2D, text: string, width: number, font: string) {
  ctx.font = font.replace('%s', '100')
  return Math.floor((100 * width) / ctx.measureText(text).width)
}

/**
 * 앞면 (실제 SK 사원증 모양) — 흰 케이스 · 위 덮개 · 종이 위에 SK 로고 · 소속 · 이름 · 크게 그은 나비 선
 * logoAlpha: 작은 SK 나비 진하기 (스크롤하면 점으로 바뀌며 사라짐)
 */
export function paintBadgeFrontSk(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  logoAlpha = 1,
  person: BadgePerson = DEFAULT_PERSON,
) {
  const t = readTokens()
  toUnits(ctx, width)
  const w = UNIT_W
  const h = (height / width) * UNIT_W
  const { x: ix, y: iy } = SK_INSERT

  ctx.save()
  skHolder(ctx, t, w, h)

  // 아래쪽에 크게 들어간 나비 — 로고 모양 그대로, 주황에서 빨강으로 (오른쪽은 종이 밖으로 잘림)
  ctx.save()
  ctx.translate(
    ix + BIG_WING_AT.x - BIG_WING_FROM[0] * BIG_WING_AT.scale,
    iy + BIG_WING_AT.y - BIG_WING_FROM[1] * BIG_WING_AT.scale,
  )
  ctx.scale(BIG_WING_AT.scale, BIG_WING_AT.scale)
  const wing = ctx.createLinearGradient(...BIG_WING_FROM, ...BIG_WING_TO)
  wing.addColorStop(0, t.orange)
  wing.addColorStop(1, t.red)
  ctx.fillStyle = wing
  ctx.fill(new Path2D(BIG_WING_PATH))
  ctx.restore()

  skMark(ctx, t, logoAlpha)
  skAffiliation(ctx, t)

  // 이름 · 영문 이름
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = t.ink
  // 이름은 사원증 가로 절반 넘게(이름 길이와 상관없이 같은 폭), 영문 이름은 사진 비율
  ctx.save()
  ctx.letterSpacing = '2px'
  const nameFont = `700 %spx ${t.font}`
  const nameSize = sizeForWidth(ctx, person.name, NAME_W, nameFont)
  ctx.font = nameFont.replace('%s', String(nameSize))
  ctx.fillText(person.name, SK_MARK.x - 2, 362)
  ctx.restore()
  const enFont = `500 %spx ${t.font}`
  const enSize = Math.min(36, sizeForWidth(ctx, person.en, NAME_W, enFont))
  ctx.font = enFont.replace('%s', String(enSize))
  ctx.fillText(person.en, SK_MARK.x + 2, 412)
  ctx.restore()

  skInsertEdge(ctx, t)
}

/** 뒷면 (실제 SK 사원증 모양) — 같은 케이스, 흰 종이에 이니셜 · 이름 · 역할 */
export function paintBadgeBackSk(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  _logoAlpha = 1,
  person: BadgePerson = DEFAULT_PERSON,
) {
  const t = readTokens()
  toUnits(ctx, width)
  const w = UNIT_W
  const h = (height / width) * UNIT_W
  const { x: ix, y: iy, w: iw, h: ih } = SK_INSERT
  const cx = ix + iw / 2
  const left = ix + 28
  const right = ix + iw - 28

  ctx.save()
  skHolder(ctx, t, w, h, false)

  // 사진 자리 4:5 — 가운데, 둥근 모서리 · 옅은 테두리. 사진 대신 영문 이니셜
  const photo = { w: 232, h: 290, y: iy + 48, r: 12 }
  const px = cx - photo.w / 2
  ctx.save()
  roundRect(ctx, px, photo.y, photo.w, photo.h, photo.r)
  ctx.clip()
  const tone = ctx.createLinearGradient(px, photo.y, px + photo.w, photo.y + photo.h)
  tone.addColorStop(0, t.peach50)
  tone.addColorStop(1, t.peach150)
  ctx.fillStyle = tone
  ctx.fillRect(px, photo.y, photo.w, photo.h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = t.navy
  ctx.font = `800 104px ${t.font}`
  // 대문자는 글자 상자 가운데보다 위에 보여서 실제 글자 높이로 세로 가운데를 맞춤
  const initials = badgeInitials(person.en)
  const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = ctx.measureText(initials)
  ctx.fillText(initials, cx, photo.y + (photo.h + up - down) / 2)
  ctx.restore()
  roundRect(ctx, px, photo.y, photo.w, photo.h, photo.r)
  ctx.strokeStyle = t.border
  ctx.lineWidth = 1.5
  ctx.stroke()

  // 이름 · 영문 이름 (가운데)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = t.ink
  ctx.save()
  ctx.font = `700 56px ${t.font}`
  ctx.letterSpacing = '2px'
  ctx.fillText(person.name, cx + 1, photo.y + photo.h + 80)
  ctx.restore()
  ctx.fillStyle = t.secondary
  ctx.font = `500 26px ${t.font}`
  ctx.fillText(person.en, cx, photo.y + photo.h + 118)

  // 빨강 → 주황 짧은 줄
  const ruleY = photo.y + photo.h + 148
  const rule = ctx.createLinearGradient(cx - 28, 0, cx + 28, 0)
  rule.addColorStop(0, t.red)
  rule.addColorStop(1, t.orange)
  ctx.fillStyle = rule
  ctx.fillRect(cx - 28, ruleY, 56, 4)

  // 역할 — ROLE 아래 테두리 칩을 가운데로
  ctx.save()
  ctx.fillStyle = t.red
  ctx.font = `700 16px ${t.font}`
  ctx.letterSpacing = '2.4px'
  ctx.fillText('ROLE', cx + 1.2, ruleY + 56)
  ctx.restore()
  ctx.font = `700 24px ${t.font}`
  const chipH = 52
  const gap = 10
  const widths = person.roles.map((role) => ctx.measureText(role).width + 40)
  let x = cx - (widths.reduce((sum, cw) => sum + cw, 0) + gap * (widths.length - 1)) / 2
  const chipY = ruleY + 74
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 2
  for (const [i, role] of person.roles.entries()) {
    roundRect(ctx, x, chipY, widths[i], chipH, chipH / 2)
    ctx.strokeStyle = t.ink
    ctx.stroke()
    ctx.fillStyle = t.ink
    ctx.fillText(role, x + widths[i] / 2, chipY + chipH / 2 + 0.5)
    x += widths[i] + gap
  }

  // 종이 아래 — JevE 로고 · SKALA
  const footY = iy + ih - 44
  jeveLogo(ctx, left, footY - 11, 22, t.ink)
  ctx.save()
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = t.muted
  ctx.font = `600 16px ${t.font}`
  ctx.letterSpacing = '2.4px'
  ctx.fillText('SKALA', right + 2.4, footY)
  ctx.restore()
  ctx.restore()

  skInsertEdge(ctx, t)
}

/* ───────────── 카드 모양 고르기 ───────────── */

type BadgePainter = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  logoAlpha?: number,
  person?: BadgePerson,
) => void

/** 모양마다 앞뒤 그림 · 카드 비율 · 나비 자리 */
const BADGE_STYLES = {
  /** 실제 SK 사원증처럼 — 좁고 긴 흰 케이스, 이름 · 큰 나비 선 */
  sk: { front: paintBadgeFrontSk, back: paintBadgeBackSk, orientation: 'tall', logo: SK_LOGO },
  /** 큰 선 그림 인물 · 세로 이름 · 굵은 직무 */
  minimal: {
    front: paintBadgeFrontMinimal,
    back: paintBadgeBackMinimal,
    orientation: 'portrait',
    logo: CORNER_LOGO,
  },
  /** 남색 띠 · 사진 · 기술 · 프로젝트 */
  classic: {
    front: paintBadgeFront,
    back: paintBadgeBack,
    orientation: 'portrait',
    logo: CORNER_LOGO,
  },
} satisfies Record<
  string,
  {
    front: BadgePainter
    back: BadgePainter
    orientation: Orientation
    logo: typeof CORNER_LOGO
  }
>

/** 지금 쓰는 사원증 모양 — 바꾸려면 여기만 고치면 됨 (sk · minimal · classic) */
const CARD_STYLE: keyof typeof BADGE_STYLES = 'sk'
export const BADGE = BADGE_STYLES[CARD_STYLE]
/** 앞면 SK 나비 자리 (카드 앞면 비율 0~1) — 스크롤하면 이 자리에서 나비 점이 나옴 */
export const BADGE_LOGO = BADGE.logo
