import type { ButtonHTMLAttributes } from 'react'

import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'

interface PillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary: 남색 바탕 + 빨간 원 · plain: 바탕 없이 글자 + 화살표 */
  variant?: 'primary' | 'plain'
  /** 오른쪽 원 안 화살표 — up-right: 대각선 · right: 오른쪽 (마우스를 올리면 45° 더 돎) */
  arrow: 'up-right' | 'right'
}

/** 랜딩 알약 버튼 — 글자 + 오른쪽 둥근 화살표 (데모 btn · btn-dot) */
export default function PillButton({
  variant = 'primary',
  arrow,
  className,
  children,
  ...props
}: PillButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'group inline-flex h-12.75 items-center gap-3.5 rounded-full pr-2 pl-6 text-label-button whitespace-nowrap transition-[transform,background-color,border-color] duration-300 ease-lens active:scale-98',
        'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus',
        variant === 'primary' ? 'bg-selected text-on-brand' : 'text-primary',
        className,
      )}
      {...props}
    >
      {children}
      <span
        aria-hidden
        className={cn(
          'grid size-9 place-items-center rounded-full transition-transform duration-350 ease-lens group-hover:translate-x-0.5 group-hover:-translate-y-px',
          variant === 'primary' && 'bg-brand text-on-brand',
        )}
      >
        <Icon
          name="arrow-up"
          size={15}
          className={cn(
            'transition-transform duration-350 ease-lens',
            arrow === 'up-right'
              ? 'rotate-45 group-hover:rotate-90'
              : 'rotate-90 group-hover:rotate-135',
          )}
        />
      </span>
    </button>
  )
}
