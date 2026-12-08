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

/** 역량 프로필 상단 카드 — 이름 · ID · 입사일 · 경력기산일(연차) + AI 3줄 요약 (3개년 성과 제외) */
export default function DetailProfile({ detail, nameId }: DetailProfileProps) {
  const position = positionLabel(detail)
  const joinDate = formatDateDots(detail.axStartYear)
  const careerStartDate = formatDateDots(detail.startYear)
  const summaryLines = (detail.summary ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-6 rounded-xl bg-subtle/60 px-6 py-5">
        <span
          aria-hidden
          className="flex size-24 shrink-0 items-center justify-center rounded-full bg-linear-135 from-profile-start to-profile-end text-title-initial text-brand"
        >
          {detail.name.trim().charAt(0)}
        </span>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2 id={nameId} className="truncate text-title-profile text-primary">
              {detail.name}
            </h2>
            <span className="shrink-0 rounded-sm bg-surface px-2 py-0.5 text-small-medium text-secondary">
              {detail.employeeNo ?? detail.id}
            </span>
            {position && <span className="text-body-medium text-secondary">{position}</span>}
          </div>

          <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 text-small text-secondary">
            {joinDate && (
              <div className="flex items-center gap-1.5">
                <dt className="font-semibold text-primary">입사일</dt>
                <dd>{joinDate}</dd>
              </div>
            )}
            {(careerStartDate || detail.years !== null) && (
              <div className="flex items-center gap-1.5">
                <dt className="font-semibold text-primary">
                  {careerStartDate ? '경력기산일' : '경력'}
                </dt>
                <dd>
                  {careerStartDate
                    ? `${careerStartDate}${detail.years !== null ? ` (${detail.years}년)` : ''}`
                    : `${detail.years}년`}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {summaryLines.length > 0 && (
        <section
          aria-label="AI 3줄 요약"
          className="flex flex-col gap-2 rounded-xl border border-divider bg-surface px-5 py-4"
        >
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-subtle px-2.5 py-0.5 text-small-medium text-brand">
              AI 요약
            </span>
            <span className="text-small text-placeholder">
              확정된 이력과 프로필을 바탕으로 AI가 생성한 3줄 요약입니다.
            </span>
          </div>
          <ul className="flex flex-col gap-1.5 text-body text-primary">
            {summaryLines.map((line, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
