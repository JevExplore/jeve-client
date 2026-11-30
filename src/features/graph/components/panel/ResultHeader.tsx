interface ResultHeaderProps {
  title: string
  count: number
  /** 검색 기준 요약 (예: 같은 사업 (모든 단계)) */
  criteria: string
  /** 고객사 · 사업 코드 (예: SK하이닉스 · 사업 B0012) */
  scope: string
}

/** Figma Graph Panel / Header (82:225) — 질문 · 결과 수 · 검색 기준 */
export default function ResultHeader({ title, count, criteria, scope }: ResultHeaderProps) {
  return (
    // max-w-full: 좁을 때 GraphPanel 머리가 세로로 쌓이면(items-start) 글 길이만큼 넓어져서 말줄임 없이 잘림
    <div className="flex max-w-full min-w-0 flex-col gap-2">
      <h1 title={title} className="truncate text-title-panel text-primary">
        {title}
      </h1>
      <div className="flex min-w-0 items-center gap-2">
        <span className="max-w-40 shrink-0 truncate rounded-full bg-brand-subtle px-2.5 py-0.75 text-small-strong text-brand">
          결과 {count}명
        </span>
        <span className="max-w-65 shrink-0 truncate rounded-full bg-subtle px-2.5 py-0.75 text-small-medium text-secondary">
          검색 기준 · {criteria}
        </span>
        <span className="min-w-0 truncate text-small text-placeholder">{scope}</span>
      </div>
    </div>
  )
}
