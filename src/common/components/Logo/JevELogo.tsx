import type { CSSProperties } from 'react'

import logoUrl from '@/assets/logos/jeve-logo-white.svg'
import { cn } from '@/common/utils/cn'

// SVG viewBox 비율 (103.38 × 56.2286)
const ASPECT_RATIO = '103.38 / 56.2286'
const mask = `url("${logoUrl}") center / contain no-repeat`
const style: CSSProperties = { aspectRatio: ASPECT_RATIO, mask, WebkitMask: mask }

interface JevELogoProps {
  /** 높이 클래스로 크기 지정 (예: h-7). 색은 글자색 (text-brand, text-on-brand) */
  className?: string
}

/** Figma Logo/JevE (74:23) — Type=Brand는 text-brand, White는 text-on-brand */
export default function JevELogo({ className }: JevELogoProps) {
  return (
    <span
      role="img"
      aria-label="JevE"
      className={cn('inline-block shrink-0 bg-current', className)}
      style={style}
    />
  )
}
