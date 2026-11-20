import type { ButtonHTMLAttributes } from 'react'

import { cn } from '@/common/utils/cn'

type ButtonVariant = 'primary' | 'secondary'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary: 주요 실행 (SK Red) · secondary: 보조 (흰 배경 + 테두리) */
  variant?: ButtonVariant
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  // Figma Button/Primary (39:81) — 52px, Title/Card
  primary:
    'h-13 rounded-md bg-action-primary px-6 text-title-card text-on-brand enabled:hover:bg-action-primary-hover disabled:bg-action-primary-disabled disabled:text-disabled',
  // Figma Button/Secondary (105:85) — 48px, Label/Button
  secondary:
    'h-12 rounded-control border border-default bg-surface px-5 text-label-button text-primary enabled:hover:border-strong enabled:hover:bg-surface-hover disabled:text-disabled',
}

export default function Button({
  variant = 'primary',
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
        className,
      )}
      {...props}
    />
  )
}
