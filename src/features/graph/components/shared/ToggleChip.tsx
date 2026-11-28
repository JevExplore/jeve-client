import type { ComponentProps } from 'react'

import { cn } from '@/common/utils/cn'

interface ToggleChipProps extends ComponentProps<'button'> {
  selected?: boolean
  /** default: 필터 칩 (Body 13px) · small: 그래프 도구 모음 등 작은 칩 (Small 12px, 그림자) */
  size?: 'default' | 'small'
}

const SIZE_CLASS = {
  default: { on: 'text-body-strong', off: 'text-body-medium' },
  small: { on: 'text-small-strong', off: 'text-small-medium' },
}

/**
 * Figma Filter Chip (81:49 선택 · 81:47 기본) — 누르면 켜고 끄는 둥근 칩
 * 필터 패널 (역할 · 연차 · 고객사) 과 그래프 도구 모음이 함께 씀
 */
export default function ToggleChip({
  selected = false,
  size = 'default',
  className,
  ...props
}: ToggleChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'max-w-full truncate rounded-full border px-3 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-focus',
        size === 'small' && 'shadow-float',
        selected
          ? cn('border-transparent bg-brand-subtle text-brand', SIZE_CLASS[size].on)
          : cn(
              'border-subtle bg-surface text-secondary hover:border-strong hover:text-primary',
              SIZE_CLASS[size].off,
            ),
        className,
      )}
      {...props}
    />
  )
}
