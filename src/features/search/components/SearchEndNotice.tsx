import { buildNotFoundSegments, type NotFoundItem } from '@/api/search'

const FIELD_LABELS: Record<string, string> = {
  client: '고객사',
  project: '프로젝트',
  program: '사업',
  tech: '기술',
  skill: '기술',
  role: '역할',
  domain: '도메인',
  person: '인물',
}

interface SearchEndNoticeProps {
  question: string
  guide?: string | null
  notFound?: readonly NotFoundItem[] | null
}

/**
 * 검색 에이전트 status: "end" 안내 카드.
 * notFound[].spans는 유니코드 코드 포인트 인덱스 기준으로 원문 질문에서 강조 표시한다.
 */
export default function SearchEndNotice({ question, guide, notFound }: SearchEndNoticeProps) {
  const items = notFound ?? []
  const segments = buildNotFoundSegments(question, items)
  const hasHighlightedSpan = segments.some((seg) => seg.highlighted)

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex w-full flex-col gap-3 rounded-xl border border-subtle bg-surface px-5 py-4"
    >
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-brand-subtle px-2.5 py-0.5 text-label-strong text-brand">
          검색 안내
        </span>
        <span className="text-body-medium text-secondary">
          질문에서 일치하는 항목을 찾지 못해 검색을 마무리했어요.
        </span>
      </div>

      {hasHighlightedSpan && (
        <p className="rounded-lg bg-subtle px-3.5 py-2.5 text-body-medium leading-relaxed text-primary">
          {segments.map((seg, idx) =>
            seg.highlighted ? (
              <mark
                key={`${idx}-${seg.text}`}
                className="rounded bg-brand-subtle px-1 py-0.5 font-semibold text-brand"
              >
                {seg.text}
              </mark>
            ) : (
              <span key={`${idx}-${seg.text}`}>{seg.text}</span>
            ),
          )}
        </p>
      )}

      {items.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item, idx) => (
            <span
              key={`${item.field}-${item.text}-${idx}`}
              className="inline-flex items-center gap-1 rounded-full border border-subtle bg-subtle px-2.5 py-0.5 text-label-nav text-secondary"
            >
              <span className="font-semibold text-primary">
                {Object.hasOwn(FIELD_LABELS, item.field) ? FIELD_LABELS[item.field] : item.field}
              </span>
              <span>‘{item.text}’</span>
            </span>
          ))}
        </div>
      )}

      {guide && (
        <p className="text-body-medium leading-relaxed whitespace-pre-line text-secondary">
          {guide}
        </p>
      )}
    </div>
  )
}
