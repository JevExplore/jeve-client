import { useRef, useState } from 'react'

import DropdownButton from '@/common/components/DropdownButton/DropdownButton'
import Menu from '@/common/components/Menu/Menu'
import { cn } from '@/common/utils/cn'

export interface FilterOption<T extends string> {
  value: T
  label: string
}

interface FilterDropdownProps<T extends string> {
  /** 첫 항목(전체)을 골랐을 때 버튼 글자 */
  label: string
  /** 첫 항목은 '전체'처럼 거르지 않는 값 */
  options: FilterOption<T>[]
  value: T
  onChange: (value: T) => void
  'aria-label': string
}

/** 표 위 필터 — 누르면 메뉴가 열리고 하나를 고름. 거르는 중이면 버튼에 고른 값과 강조 */
export default function FilterDropdown<T extends string>({
  label,
  options,
  value,
  onChange,
  'aria-label': ariaLabel,
}: FilterDropdownProps<T>) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const active = value !== options[0]?.value
  const selected = options.find((option) => option.value === value)

  return (
    <>
      <DropdownButton
        ref={buttonRef}
        label={active && selected ? selected.label : label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(active && 'border-brand bg-brand-subtle hover:bg-brand-subtle')}
      />
      {open && (
        <Menu
          anchorRef={buttonRef}
          aria-label={ariaLabel}
          onClose={() => setOpen(false)}
          items={options.map((option) => ({
            label: option.label,
            icon: option.value === value ? 'check' : undefined,
            onSelect: () => onChange(option.value),
          }))}
        />
      )}
    </>
  )
}
