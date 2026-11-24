import type { ButtonHTMLAttributes } from 'react'

import { cn } from '@/common/utils/cn'

type ButtonVariant = 'primary' | 'secondary' | 'tonal'
type ButtonSize = 'default' | 'small' | 'pill'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary: 주요 실행 (SK Red) · secondary: 보조 (흰 배경 + 테두리) · tonal: 강조한 보조 (연한 빨강) */
  variant?: ButtonVariant
  /** small: 표 안의 작은 버튼 (예: 홈 미매칭 표기의 '역할 지정') · pill: 목록 제목 옆 알약 버튼 (예: 별칭 추가) */
  size?: ButtonSize
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  // Figma Button/Primary (39:81) — 52px, Title/Card
  primary:
    'h-13 rounded-md bg-action-primary px-6 text-title-card text-on-brand enabled:hover:bg-action-primary-hover disabled:bg-action-primary-disabled disabled:text-disabled',
  // Figma Button/Secondary (105:85) — 48px, Label/Button
  secondary:
    'h-12 rounded-control border border-default bg-surface px-5 text-label-button text-primary enabled:hover:border-strong enabled:hover:bg-surface-hover disabled:text-disabled',
  tonal:
    'h-12 rounded-control bg-action-tonal px-5 text-label-button text-brand enabled:hover:bg-action-tonal/70 disabled:text-disabled',
}

// 표 안의 작은 버튼: 크기만 줄이고, 흰 버튼은 테두리를 옅게
const SMALL_CLASS = 'h-auto rounded-md px-3 py-1.5'
const SMALL_VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'text-small-strong',
  secondary: 'border-subtle text-small-medium',
  tonal: 'text-small-strong',
}

// 목록 화면 제목 줄의 알약 버튼 (Figma Primary Action — 검색창과 같은 40px 높이)
const PILL_CLASS = 'h-auto gap-1.5 rounded-full py-2.5 pr-4 pl-3.5 text-body-strong'

export default function Button({
  variant = 'primary',
  size = 'default',
  type = 'button',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed',
        VARIANT_CLASS[variant],
        size === 'small' && [SMALL_CLASS, SMALL_VARIANT_CLASS[variant]],
        size === 'pill' && PILL_CLASS,
        className,
      )}
      {...props}
    />
  )
}
