import { cn } from '@/common/utils/cn'

import { SWALLOW_BODY, SWALLOW_OFFSET, SWALLOW_TAIL, VIEW_BOX, WORDMARK } from './jeve-logo-paths'

const TONES = {
  /** 밝은 바탕 — 빨간 제비 + 진한 글자 */
  brand: { swallow: 'text-brand', word: 'text-primary' },
  /** 빨간 바탕 — 전부 흰색 */
  white: { swallow: 'text-on-brand', word: 'text-on-brand' },
} as const

interface JevELogoProps {
  /** 높이 클래스로 크기 지정 (예: h-7) */
  className?: string
  /** 바탕에 맞춘 색. 기본은 밝은 바탕용 */
  tone?: keyof typeof TONES
}

/** 확정 로고 (Stage.svg) — 제비 두 조각 + JevE 글자 한 조각. 원본 좌표 그대로 씀 (경로는 jeve-logo-paths) */
export default function JevELogo({ className, tone = 'brand' }: JevELogoProps) {
  const colors = TONES[tone]
  return (
    <svg
      role="img"
      aria-label="JevE"
      viewBox={VIEW_BOX}
      fill="currentColor"
      className={cn('inline-block w-auto shrink-0', className)}
    >
      <g transform={SWALLOW_OFFSET} className={colors.swallow}>
        <path d={SWALLOW_BODY} />
        <path d={SWALLOW_TAIL} />
      </g>
      <path d={WORDMARK} className={colors.word} />
    </svg>
  )
}
