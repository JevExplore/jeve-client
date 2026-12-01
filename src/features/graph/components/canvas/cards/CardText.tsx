interface CardLinesProps {
  title: string
  sub?: string
  /** 보조 글자를 위에 (프로젝트 · 사업은 코드를 먼저) */
  subFirst?: boolean
}

/** 카드 글자 두 줄 — 제목과 보조 글자 */
export function CardLines({ title, sub, subFirst = false }: CardLinesProps) {
  const subLine = sub && <span className="truncate text-caption text-placeholder">{sub}</span>
  return (
    <span className="flex min-w-0 flex-col">
      {subFirst && subLine}
      <span className="truncate text-body-strong text-primary">{title}</span>
      {!subFirst && subLine}
    </span>
  )
}
