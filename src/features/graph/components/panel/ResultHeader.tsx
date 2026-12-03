interface ResultHeaderProps {
  title: string
  count: number
  /** 서버 전체 건수 기준 배지 문구 (예: 결과 230명 · 100명 이상). 없으면 count로 표기 */
  countLabel?: string
  /** 검색 기준 요약 (예: 같은 사업 (모든 단계)). 조건이 없으면 생략 */
  criteria?: string
  /** 고객사 · 사업 코드 (예: SK하이닉스 · 사업 B0012). 없으면 생략 */
  scope?: string
}

/** Figma Graph Panel / Header (82:225) — 질문 · 결과 수 · 검색 기준 */
export default function ResultHeader({
  title,
  count,
  countLabel,
  criteria,
  scope,
}: ResultHeaderProps) {
  return (
    // max-w-full: 좁을 때 GraphPanel 머리가 세로로 쌓이면(items-start) 글 길이만큼 넓어져서 말줄임 없이 잘림
    <div className="flex max-w-full min-w-0 flex-col gap-2.5">
      <h1 title={title} className="truncate text-title-page text-primary">
        {title}
      </h1>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="max-w-44 shrink-0 truncate rounded-full bg-brand-subtle px-3 py-1 text-label-strong text-brand">
          {countLabel ?? `결과 ${count}명`}
        </span>
        {criteria && (
          <span className="max-w-80 shrink-0 truncate rounded-full bg-subtle px-3 py-1 text-label-nav text-secondary">
            검색 기준 · {criteria}
          </span>
        )}
        {scope && (
          <span className="min-w-0 truncate text-body-large text-placeholder">{scope}</span>
        )}
      </div>
    </div>
  )
}
