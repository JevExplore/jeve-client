import { useId } from 'react'
import { useQuery } from '@tanstack/react-query'

import type { CompareCell, PeopleComparison } from '@/api/graph'
import { graphQueries } from '@/api/query-keys'
import { Button, Dialog, IconButton } from '@/common/components'
import { useQuerySession } from '@/common/hooks/useQuerySession'
import { cn } from '@/common/utils/cn'
import { WorkBadge, workUntil } from '@/features/search'

import { kindLabel } from '../../constants'
import type { ComparedPerson } from '../../hooks/useCompareSelection'

interface ComparePeopleDialogProps {
  open: boolean
  people: readonly ComparedPerson[]
  onClose: () => void
  /** 이름을 누르면 그 사람 상세. 비교 창 위에 뜨고 닫으면 비교로 돌아옴 */
  onOpenDetail: (person: ComparedPerson) => void
}

/** 여러 인물 비교 — 누가 무엇을 얼마나 했는지 한 표로. 점수나 순위는 매기지 않음 */
export default function ComparePeopleDialog({
  open,
  people,
  onClose,
  onOpenDetail,
}: ComparePeopleDialogProps) {
  const titleId = useId()
  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby={titleId}
      className="max-h-[calc(100dvh-1rem)] w-240 overflow-hidden rounded-xl border border-modal shadow-modal"
      bodyClassName="flex max-h-[calc(100dvh-1rem-2px)] flex-col gap-4 p-4 sm:p-5"
    >
      <div className="flex shrink-0 items-center justify-between gap-3">
        <h2 id={titleId} className="text-title-card text-primary">
          인물 비교
        </h2>
        <IconButton icon="x" aria-label="닫기" onClick={onClose} data-autofocus />
      </div>
      {/* 열 때만 불러옴 */}
      {open && <Comparison people={people} onOpenDetail={onOpenDetail} />}
    </Dialog>
  )
}

function Comparison({
  people,
  onOpenDetail,
}: Pick<ComparePeopleDialogProps, 'people' | 'onOpenDetail'>) {
  const { data, isPending, isFetching, refetch } = useQuery(
    graphQueries.compare(
      useQuerySession(),
      people.map(({ id }) => id),
    ),
  )
  if (!data) {
    const waiting = isPending && isFetching
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-body-large text-placeholder">
        <p role="status">{waiting ? '비교표를 만드는 중이에요.' : '비교표를 불러오지 못했어요.'}</p>
        {!waiting && (
          <Button variant="secondary" onClick={() => void refetch()}>
            다시 불러오기
          </Button>
        )}
      </div>
    )
  }
  const names = new Map(data.people.map(({ personId, name }) => [personId, name]))
  return (
    <div
      role="region"
      aria-label="비교 내용"
      tabIndex={0}
      className="flex min-h-0 flex-col gap-5 overflow-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
    >
      <table className="w-full min-w-max border-separate border-spacing-0 text-left">
        <caption className="sr-only">
          고른 인물의 역할, 기술, 고객사, 도메인 경험을 개월 수로 비교한 표
        </caption>
        <thead>
          <tr>
            <td className="sticky top-0 left-0 z-20 w-40 border-b border-divider bg-surface" />
            {data.people.map((person) => (
              <th
                key={person.personId}
                scope="col"
                className="sticky top-0 z-10 min-w-32 border-b border-divider bg-surface px-3 pb-2 align-top font-normal"
              >
                <button
                  type="button"
                  onClick={() => onOpenDetail({ id: person.personId, name: person.name })}
                  aria-label={`${person.name} 상세보기`}
                  className="rounded-sm text-label-strong text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus"
                >
                  {person.name}
                </button>
                <span className="block text-caption text-secondary tabular-nums">
                  사내 프로젝트 {person.projects}개
                </span>
                <span className="mt-1 flex items-center gap-1.5 text-caption text-secondary">
                  <WorkBadge busy={person.busy} />
                  {workUntil(person.busy)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        {data.kinds
          .filter(({ rows }) => rows.length > 0)
          .map(({ kind, rows, total }) => (
            <tbody key={kind}>
              <tr>
                <th
                  scope="rowgroup"
                  colSpan={data.people.length + 1}
                  className="pt-4 pb-1.5 font-normal"
                >
                  <span className="sticky left-0 text-label-strong text-primary">
                    {kindLabel(kind)}
                    {total > rows.length && (
                      <span className="ml-2 text-caption text-placeholder">
                        {total}개 중 {rows.length}개
                      </span>
                    )}
                  </span>
                </th>
              </tr>
              {rows.map(({ name, cells }, index) => (
                <tr key={`${name}-${index}`}>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 max-w-40 border-b border-subtle bg-surface py-2 pr-3 text-body-medium wrap-anywhere text-secondary"
                  >
                    {name}
                  </th>
                  {data.people.map(({ personId }, column) => (
                    <td key={personId} className="border-b border-subtle px-3 py-2">
                      <Cell cell={cells[column] ?? null} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
      </table>
      <section className="flex flex-col gap-2">
        <h3 className="text-label-strong text-primary">같이 일한 기간</h3>
        {data.together.length === 0 ? (
          <p className="text-body-medium text-placeholder">
            같은 프로젝트에 참여한 적이 없는 사람들이에요.
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {data.together.map((pair) => (
              <li
                key={pair.people.join()}
                className="flex flex-wrap items-baseline gap-x-2 text-body-medium text-secondary"
              >
                <span className="text-body-strong text-primary">
                  {pair.people.map((id) => names.get(id) ?? id).join(' · ')}
                </span>
                <span className="tabular-nums">{togetherLabel(pair.months)}</span>
                <span className="text-placeholder">{projectsLabel(pair)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function togetherLabel(months: number | null) {
  if (months === null) return '같은 프로젝트, 겹친 기간은 모름'
  return months > 0 ? `${months}개월` : '같은 프로젝트, 다른 시기'
}

function projectsLabel({ projects, total }: PeopleComparison['together'][number]) {
  const rest = total - projects.length
  return `${projects.join(', ')}${rest > 0 ? ` 외 ${rest}개` : ''}`
}

function Cell({ cell }: { cell: CompareCell | null }) {
  if (!cell) {
    return (
      <span className="text-body-medium text-placeholder">
        <span aria-hidden>–</span>
        <span className="sr-only">없음</span>
      </span>
    )
  }
  const { months, ongoing, last, level } = cell
  const when = ongoing ? '진행 중' : last && `마지막 ${last}`
  return (
    <span className="flex flex-col">
      <span
        className={cn(
          'tabular-nums',
          months === null ? 'text-body-medium text-secondary' : 'text-body-strong text-primary',
        )}
      >
        {months === null ? '보유' : `${months}개월`}
        {level && <span className="ml-1.5 text-caption text-secondary">숙련도 {level}</span>}
      </span>
      {when && <span className="text-caption text-placeholder tabular-nums">{when}</span>}
    </span>
  )
}
