import type { InputHTMLAttributes, ReactNode } from 'react'

import radioDefault from '@/assets/radio/default.svg'
import radioSelected from '@/assets/radio/selected.svg'
import { cn } from '@/common/utils/cn'

interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  children?: ReactNode
}

/** Figma Radio (266:67) — 16px. 같은 name끼리 하나만 선택 */
export default function Radio({ children, className, ...inputProps }: RadioProps) {
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2', className)}>
      <input type="radio" className="peer sr-only" {...inputProps} />
      <img
        src={radioDefault}
        alt=""
        width={16}
        height={16}
        className="shrink-0 rounded-full peer-checked:hidden peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus"
      />
      <img
        src={radioSelected}
        alt=""
        width={16}
        height={16}
        className="hidden shrink-0 rounded-full peer-checked:block peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus"
      />
      {children}
    </label>
  )
}
