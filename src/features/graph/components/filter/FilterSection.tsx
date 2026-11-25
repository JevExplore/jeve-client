import { useId, type ReactNode } from 'react'

interface FilterSectionProps {
  title: string
  children: ReactNode
}

/** 필터 패널의 한 묶음 — 제목 + 내용 (Figma 82:384 등) */
export default function FilterSection({ title, children }: FilterSectionProps) {
  const titleId = useId()

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2.5">
      <h3 id={titleId} className="truncate text-body-strong text-primary">
        {title}
      </h3>
      {children}
    </section>
  )
}
