import { Badge } from '@/common/components'

interface WorkStatusProps {
  /** 지금 하는 일 ("2027-03까지 투입 예정"). null이면 투입 중이 아님, 없으면 아직 모름 */
  busy?: string | null
  /** 다음 일이 시작하는 달 ("2027-01"). 지금 하는 일이 없을 때만 보여 줌 */
  nextStart?: string | null
  /** 지금 하는 프로젝트 이름 */
  projects: string[]
}

/** 상세 창 요약 상자 오른쪽 위 — 지금 투입 중인지, 언제까지 무엇을 하는지. 서버가 모르면 아무것도 안 보여 줌 */
export default function WorkStatus({ busy, nextStart, projects }: WorkStatusProps) {
  if (busy === undefined) return null
  // 끝나는 날을 모르면 서버가 "투입 중"만 줌
  const until = busy === '투입 중' ? '종료일 미정' : busy?.replace(/ 투입 예정$/, '')
  const free = nextStart ? `${nextStart}부터 투입 예정` : '지금 하는 프로젝트 없음'
  const more = projects.length > 1 ? ` 외 ${projects.length - 1}건` : ''

  return (
    <div
      role="group"
      aria-label="투입 상태"
      className="flex shrink-0 flex-col gap-0.5 rounded-tile border border-divider bg-surface px-3 py-1.5 sm:ms-auto sm:max-w-64"
    >
      <p className="flex items-center gap-1.5 text-body-medium text-primary">
        <Badge tone={busy ? 'warning' : 'success'}>{busy ? '투입 중' : '투입 가능'}</Badge>
        {until ?? free}
      </p>
      {projects.length > 0 && (
        <p className="flex text-body text-secondary" title={projects.join(', ')}>
          <span className="sr-only">{projects.join(', ')}</span>
          <span aria-hidden className="truncate">
            {projects[0]}
          </span>
          {more && (
            <span aria-hidden className="shrink-0 whitespace-pre">
              {more}
            </span>
          )}
        </p>
      )}
    </div>
  )
}
