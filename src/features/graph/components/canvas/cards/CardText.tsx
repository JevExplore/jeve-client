interface CardLinesProps {
  title: string
  sub?: string
}

/** 카드 글자 두 줄 — 제목과 보조 글자 (멀리서 볼 때는 보조 줄을 숨기고 제목을 키워 읽히게) */
export function CardLines({ title, sub }: CardLinesProps) {
  return (
    <span className="flex min-w-0 flex-col">
      <span
        style={{ fontSize: 'calc(var(--text-title-card) * min(var(--name-scale, 1), 1.7))' }}
        className="truncate text-title-card leading-tight text-primary"
      >
        {title}
      </span>
      {sub && (
        <span className="truncate text-caption text-placeholder [[data-zoomed-out]_&]:hidden">
          {sub}
        </span>
      )}
    </span>
  )
}
