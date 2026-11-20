import type { InputHTMLAttributes } from 'react'

import Icon from '@/common/components/Icon/Icon'
import { cn } from '@/common/utils/cn'

interface SearchFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  /** 화면에 라벨이 없으니 스크린 리더용 이름 */
  'aria-label': string
}

/** Figma Search Field (267:77) — 목록 화면 오른쪽 위 240×40 알약형 검색창 */
export default function SearchField({ className, ...inputProps }: SearchFieldProps) {
  return (
    <div
      className={cn(
        'flex h-10 w-60 items-center gap-2 overflow-hidden rounded-full border border-subtle bg-surface px-3.5 transition-colors focus-within:border-focus not-focus-within:hover:border-strong',
        className,
      )}
    >
      <Icon name="search" size={18} className="text-icon-default" />
      <input
        type="search"
        className="min-w-0 flex-1 bg-transparent text-body text-primary outline-none placeholder:text-placeholder"
        {...inputProps}
      />
    </div>
  )
}
