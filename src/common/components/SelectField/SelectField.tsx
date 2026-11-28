import { useId, type SelectHTMLAttributes } from 'react'

import Icon from '@/common/components/Icon/Icon'
import type { IconName } from '@/common/components/Icon/icons'
import { cn } from '@/common/utils/cn'

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label: string
  leadingIcon?: IconName
  /** 아무것도 고르지 않았을 때 보이는 글자 */
  placeholder: string
  /** 글자만 주면 값도 같은 글자. 보이는 글자가 겹칠 수 있으면 { value, label }로 값을 따로 줌 (예: 인물 ID) */
  options: (string | { value: string; label: string })[]
}

const toOption = (option: string | { value: string; label: string }) =>
  typeof option === 'string' ? { value: option, label: option } : option

/** TextField와 같은 모양의 고르기 칸 (Figma Master '분류' — 48px, 펼침 화살표) */
export default function SelectField({
  label,
  leadingIcon,
  placeholder,
  options,
  id,
  className,
  value,
  ...selectProps
}: SelectFieldProps) {
  const autoId = useId()
  const selectId = id ?? autoId
  const empty = !value

  return (
    <div className={cn('flex w-full flex-col gap-2', className)}>
      <label htmlFor={selectId} className="text-label-nav text-primary">
        {label}
      </label>
      <div className="group relative flex h-12 items-center gap-3 rounded-md border border-default bg-surface px-4 transition-colors focus-within:border-thick focus-within:border-focus not-focus-within:hover:border-strong">
        {leadingIcon && (
          <Icon
            name={leadingIcon}
            className="text-icon-default group-focus-within:text-icon-primary"
          />
        )}
        <select
          id={selectId}
          value={value}
          className={cn(
            'min-w-0 flex-1 cursor-pointer appearance-none bg-transparent text-body-lead outline-none',
            empty ? 'text-placeholder' : 'text-primary',
          )}
          {...selectProps}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map(toOption).map((option) => (
            <option key={option.value} value={option.value} className="text-primary">
              {option.label}
            </option>
          ))}
        </select>
        <Icon name="chevron-down" className="pointer-events-none shrink-0 text-icon-default" />
      </div>
    </div>
  )
}
