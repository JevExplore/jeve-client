import { cn } from '@/common/utils/cn'

import type { PersonDetail } from '../../types'
import { positionLabel } from '../../utils/person-detail'
import WorkStatus from './WorkStatus'

interface DetailProfileProps {
  detail: PersonDetail
  /** 이름 요소 id (모달 이름으로 읽힘) */
  nameId: string
  /** 오른쪽 위에 닫기 말고 다른 버튼도 있음 (이름 줄이 그 밑으로 안 들어가게) */
  withActions?: boolean
}

function formatDateDots(iso: string | null | undefined): string | null {
  if (!iso) return null
  const trimmed = iso.trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed.replaceAll('-', '.') : null
}

export default function DetailProfile({ detail, nameId, withActions = false }: DetailProfileProps) {
  const position = positionLabel(detail)
  const joinDate = formatDateDots(detail.axStartYear)
  const { team, topUsedSkills, primaryDomain } = detail
  const hasFacts = topUsedSkills.length > 0 || primaryDomain !== null
  const summaryTitleId = `${nameId}-summary`
  const summaryLines = (detail.summary ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(
          'flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 ps-5 sm:ps-6',
          withActions ? 'pe-5 pt-12 sm:pe-64 sm:pt-3' : 'pe-12 pt-3',
        )}
      >
        <h2 id={nameId} className="min-w-0 text-title-profile wrap-anywhere text-primary">
          {detail.name}
        </h2>
        <span className="rounded-sm bg-subtle px-2 py-0.5 text-body-medium text-secondary">
          {detail.employeeNo ?? detail.id}
        </span>

        <dl className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1 text-body text-secondary">
          <div className="flex items-baseline gap-1.5">
            <dt className="font-semibold text-primary">입사일</dt>
            <dd>
              {joinDate ?? '—'}
              {detail.years !== null && ` (총 경력 ${detail.years}년)`}
            </dd>
          </div>
          {team && (
            <div className="flex min-w-0 items-baseline gap-1.5">
              <dt className="shrink-0 font-semibold text-primary">현재 부서</dt>
              <dd className="wrap-anywhere">{team}</dd>
            </div>
          )}
        </dl>
        {position && <span className="text-body-medium text-secondary">{position}</span>}
      </div>

      <div className="flex flex-col gap-2 rounded-xl bg-subtle/60 p-3 ps-5 sm:ps-6">
        {(hasFacts || detail.busy !== undefined) && (
          <div className="flex flex-col gap-x-4 gap-y-2 border-b border-divider pb-2 sm:flex-row sm:items-start">
            {hasFacts && (
              <dl className="flex min-w-0 flex-1 flex-col gap-2 text-body text-primary">
                {topUsedSkills.length > 0 && (
                  <div className="flex items-start gap-3">
                    <dt className="w-16 shrink-0 pt-0.5 font-semibold">주요 기술</dt>
                    <dd className="min-w-0">
                      <ul aria-label="주요 기술" className="flex flex-wrap gap-[0.28125rem]">
                        {topUsedSkills.map((skill) => (
                          <li
                            key={skill}
                            className="rounded-full border border-divider bg-surface px-2.5 py-0.5 text-body-medium wrap-anywhere"
                          >
                            {skill}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                )}
                {primaryDomain && (
                  <div className="flex items-baseline gap-3">
                    <dt className="w-16 shrink-0 font-semibold">주 도메인</dt>
                    <dd className="wrap-anywhere">
                      {primaryDomain.name}{' '}
                      <span className="font-semibold tabular-nums">
                        {primaryDomain.projectCount}건
                      </span>
                    </dd>
                  </div>
                )}
              </dl>
            )}
            <WorkStatus
              busy={detail.busy}
              nextStart={detail.nextStart}
              projects={detail.currentProjects}
            />
          </div>
        )}

        <section aria-labelledby={summaryTitleId} className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <h3 id={summaryTitleId} className="text-label-strong text-primary">
              프로필 요약
            </h3>
            {summaryLines.length > 0 && (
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
                {detail.summarySource === 'rule'
                  ? '이력 기반 자동 요약입니다'
                  : 'AI가 자동으로 생성한 요약입니다'}
              </span>
            )}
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
            <p className="text-body-large text-secondary">아직 표시할 요약이 없어요.</p>
          )}
        </section>
      </div>
    </div>
  )
}
