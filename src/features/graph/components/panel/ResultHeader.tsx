interface ResultHeaderProps {
  title: string
  /** 결과 인물 수 (오른쪽 결과 인물 목록 · 버튼과 같은 값) */
  count: number
  /** 서버가 센 전체 수. count보다 많으면 '58명 중 5명 표시', 같거나 모르면 '결과 5명' */
  total: number | null
  /** 검색 기준 요약 (예: 같은 사업 (모든 단계)). 조건이 없으면 생략 */
  criteria?: string
  /** 고객사 · 사업 코드 (예: SK하이닉스 · 사업 B0012). 없으면 생략 */
  scope?: string
}

/** Figma Graph Panel / Header (82:225) — 질문 · 결과 수 · 검색 기준 */
export default function ResultHeader({ title, count, total, criteria, scope }: ResultHeaderProps) {
  return (
    // max-w-full: 좁을 때 GraphPanel 머리가 세로로 쌓이면(items-start) 글 길이만큼 넓어져서 말줄임 없이 잘림
    <div className="flex max-w-full min-w-0 flex-col gap-2.5">
      <h1 title={title} className="truncate text-title-page text-primary">
        {title}
      </h1>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="max-w-44 shrink-0 truncate rounded-full bg-subtle px-3 py-1 text-label-strong text-primary">
          {total !== null && total > count ? `${total}명 중 ${count}명 표시` : `결과 ${count}명`}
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
