import { useId, useState, type ReactNode } from 'react'

import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'

interface FilterSectionProps {
  title: string
  /** 제목 앞 표시 (카드 종류 · 달력) */
  mark: ReactNode
  /** 내용 — 접으면 숨김 (안의 묶음이 제목을 이름으로 쓰도록 titleId를 넘김) */
  children: (titleId: string) => ReactNode
}

/** 필터 한 섹션 틀 — 제목을 누르면 접고 펼침 (처음엔 펼침) */
export default function FilterSection({ title, mark, children }: FilterSectionProps) {
  const titleId = useId()
  const bodyId = useId()
  const [open, setOpen] = useState(true)

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2.5">
      <h3 className="text-body-strong text-primary">
        <button
          type="button"
          id={titleId}
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((value) => !value)}
          className="flex w-full cursor-pointer items-center gap-2 rounded-xs text-left focus-visible:outline-2 focus-visible:outline-focus"
        >
          {mark}
          <span className="flex-1">{title}</span>
          <Icon
            name="chevron-down"
            size={14}
            className={cn('shrink-0 text-secondary transition-transform', !open && '-rotate-90')}
          />
        </button>
      </h3>
      <div id={bodyId} hidden={!open} className="flex flex-col gap-2.5">
        {children(titleId)}
      </div>
    </section>
  )
}
