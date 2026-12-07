import type { ComponentProps } from 'react'

import { cn } from '@/common/utils/cn'

interface ToggleChipProps extends ComponentProps<'button'> {
  selected?: boolean
  /** default: 필터 칩 (Body 13px) · small: 그래프 도구 모음 버튼 (Small 12px, 그림자 · 누르면 내려감) */
  size?: 'default' | 'small'
}

const SIZE_CLASS = {
  default: { on: 'text-body-strong', off: 'text-body-medium' },
  small: { on: 'text-small-strong', off: 'text-small-medium' },
}

/**
 * Figma Filter Chip (81:49 선택 · 81:47 기본) — 누르면 켜고 끄는 둥근 칩
 * 필터 패널과 그래프 도구 모음이 함께 씀. 켠 칩은 남색 계열 (빨강은 결과 인물 · 근거에만 써서 겹치지 않게)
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
        'max-w-full truncate rounded-full border px-3 py-1.5 transition-[color,background-color,border-color,box-shadow,translate] focus-visible:outline-2 focus-visible:outline-focus',
        selected
          ? cn('border-transparent bg-chip-selected text-primary', SIZE_CLASS[size].on)
          : cn(
              'border-subtle bg-surface text-secondary hover:border-strong hover:text-primary',
              SIZE_CLASS[size].off,
            ),
        // 그래프 위에 떠 있는 버튼처럼 — 진한 테두리 · 그림자, 누르면 그림자가 줄며 살짝 내려감
        size === 'small' &&
          cn(
            'shadow-floating active:translate-y-px active:shadow-float',
            !selected && 'border-default text-primary',
          ),
        className,
      )}
      {...props}
    />
  )
}
