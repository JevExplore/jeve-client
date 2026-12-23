import { buildNotFoundSegments, type NotFoundItem } from '@/api/search'

import { endGuideOf, EXAMPLE_QUESTIONS } from './end-guides'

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
  /** 검색하지 못한 사유. 제목과 예시 질문을 고름 */
  reason?: string | null
  guide?: string | null
  notFound?: readonly NotFoundItem[] | null
  /** 결과에서 이어 물은 질문인지. 예시도 이어 묻는 말로 바꿈 */
  followUp?: boolean
  /** 예시 질문을 눌렀을 때 바로 검색. 없으면 예시를 안 보여 줌 */
  onExample?: (question: string) => void
  /** 답을 기다리는 중 */
  disabled?: boolean
}

/**
 * 검색 에이전트 status: "end" 안내 카드. 사유(reason)마다 제목과 예시 질문이 다르다.
 * notFound[].spans는 유니코드 코드 포인트 인덱스 기준으로 원문 질문에서 강조 표시한다.
 */
export default function SearchEndNotice({
  question,
  reason,
  guide,
  notFound,
  followUp = false,
  onExample,
  disabled = false,
}: SearchEndNoticeProps) {
  const items = notFound ?? []
  const segments = buildNotFoundSegments(question, items)
  const hasHighlightedSpan = segments.some((seg) => seg.highlighted)
  const { title, examples } = endGuideOf(reason, items.length > 0)

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex w-full flex-col gap-3 rounded-xl border border-subtle bg-surface px-5 py-4"
    >
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-subtle px-2.5 py-0.5 text-label-strong text-primary">
          검색 안내
        </span>
        <span className="text-label-strong text-primary">{title}</span>
      </div>

      {hasHighlightedSpan && (
        <p className="rounded-lg bg-subtle px-3.5 py-2.5 text-body-medium leading-relaxed text-primary">
          {segments.map((seg, idx) =>
            seg.highlighted ? (
              <mark
                key={`${idx}-${seg.text}`}
                className="rounded bg-chip-selected px-1 py-0.5 font-semibold text-primary"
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

      {examples && onExample && (
        <div className="flex flex-col gap-2">
          <p className="text-label-nav text-placeholder">{examples}</p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_QUESTIONS.map((text) => (followUp ? `그중 ${text}` : text)).map((example) => (
              <button
                key={example}
                type="button"
                disabled={disabled}
                onClick={() => onExample(example)}
                className="rounded-full border border-subtle bg-surface px-3 py-1 text-body-medium text-secondary transition-colors focus-visible:outline-2 focus-visible:outline-focus enabled:hover:border-strong enabled:hover:text-primary disabled:opacity-50"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
