import type { CSSProperties } from 'react'

import { cn } from '@/common/utils/cn'

import { ICON_URLS, type IconName } from './icons'

interface IconProps {
  name: IconName
  /** px. Figma 기본 20, 작은 자리 16 · 18 */
  size?: number
  className?: string
  /** 의미 있는 아이콘이면 설명을 넣고, 장식이면 비워두기 */
  label?: string
}

/**
 * Figma icon/* 를 그대로 쓰는 아이콘. 색은 글자색(currentColor)을 따름
 * 예: <Icon name="search" className="text-icon-default" />
 */
export default function Icon({ name, size = 20, className, label }: IconProps) {
  // Vite가 작은 SVG를 data URL로 넣기 때문에 url("…")로 따옴표가 필요
  const mask = `url("${ICON_URLS[name]}") center / contain no-repeat`
  const style: CSSProperties = { width: size, height: size, mask, WebkitMask: mask }

  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('inline-block shrink-0 bg-current', className)}
      style={style}
    />
  )
}
