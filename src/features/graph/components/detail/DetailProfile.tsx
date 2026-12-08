import type { PersonDetail } from '../../types'
import { positionLabel } from '../../utils/person-detail'

interface DetailProfileProps {
  detail: PersonDetail
  /** 이름 요소 id (모달 이름으로 읽힘) */
  nameId: string
}

function formatDateDots(iso: string | null | undefined): string | null {
  if (!iso) return null
  const trimmed = iso.trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed.replaceAll('-', '.') : null
}

export default function DetailProfile({ detail, nameId }: DetailProfileProps) {
  const position = positionLabel(detail)
  const joinDate = formatDateDots(detail.axStartYear)
  const careerStartDate = formatDateDots(detail.startYear)
  const summaryTitleId = `${nameId}-summary`
  const summaryLines = (detail.summary ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-subtle/60 p-3 ps-5 sm:p-4 sm:ps-6">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 pr-9">
        <h2 id={nameId} className="min-w-0 text-title-profile wrap-anywhere text-primary">
          {detail.name}
        </h2>
        <span className="rounded-sm bg-surface px-2 py-0.5 text-body-medium text-secondary">
          {detail.employeeNo ?? detail.id}
        </span>

        <dl className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1 text-body text-secondary">
          <div className="flex items-baseline gap-1.5">
            <dt className="font-semibold text-primary">입사일</dt>
            <dd>{joinDate ?? '—'}</dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className="font-semibold text-primary">경력기산일</dt>
            <dd>
              {careerStartDate ?? '—'}
              {detail.years !== null && ` (${detail.years}년)`}
            </dd>
          </div>
        </dl>
        {position && <span className="text-body-medium text-secondary">{position}</span>}
      </div>

      <section
        aria-labelledby={summaryTitleId}
        className="flex flex-col gap-1.5 border-t border-divider pt-2"
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <h3 id={summaryTitleId} className="text-label-strong text-primary">
            프로필 요약
          </h3>
          <span className="inline-flex items-center gap-1 text-body text-secondary">
            <svg
              aria-hidden="true"
              className="size-4 shrink-0 text-icon-default"
              viewBox="0 0 24 24"
              fill="none"
            >
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.75" />
              <circle cx="12" cy="8" r="1" fill="currentColor" />
              <path
                d="M12 11.5v4.5"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
            AI가 자동으로 생성한 요약입니다
          </span>
        </div>
        {summaryLines.length > 0 ? (
          <ul className="flex flex-col gap-1 text-body-large wrap-anywhere break-keep text-primary">
            {summaryLines.map((line, index) => (
              <li key={index} className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-2 size-1.5 shrink-0 rounded-full bg-current text-secondary"
                />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-body-large text-secondary">아직 표시할 AI 요약이 없어요.</p>
        )}
      </section>
    </div>
  )
}
