import type { NearPerson, RelaxableCondition } from '@/api/search'
import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'

import RankNotes from './RankNotes'
import { relaxLabel } from './relax-label'
import WorkBadge from './WorkBadge'

interface RelaxConditionsProps {
  conditions: readonly RelaxableCondition[]
  /** 조건이 하나만 안 맞는 사람. 안 맞는 조건 아래에 보임 */
  near?: readonly NearPerson[]
  /** 지금 찾은 사람이 없는지 */
  empty: boolean
  /** 화면이 기간을 좁혀 보는 중이면 인원은 전체 기간 기준이라고 적음 */
  allPeriod?: boolean
  onRelax: (condition: RelaxableCondition) => void
  /** 사람을 누르면 상세를 엶. 없으면 이름만 보임 */
  onOpenPerson?: (person: NearPerson) => void
  /** 답을 기다리는 중이거나 이어 물을 수 없는 결과일 때 */
  disabled?: boolean
  className?: string
}

function guideOf(empty: boolean, most: number) {
  if (!empty) return '누르면 그 조건을 풀고 다시 검색해요.'
  return most > 0
    ? '조건을 하나 풀면 이만큼 나와요. 누르면 풀고 다시 검색해요.'
    : '하나만 빼서는 맞는 사람이 없어요. 하나를 빼고 나서 더 뺄 수 있어요.'
}

/** 결과가 적을 때 — 어떤 조건을 풀면 몇 명이 나오는지와, 그 조건만 안 맞는 사람을 보여 줌 */
export default function RelaxConditions({
  conditions,
  near = [],
  empty,
  allPeriod = false,
  onRelax,
  onOpenPerson,
  disabled = false,
  className,
}: RelaxConditionsProps) {
  const peopleOf = (key: string) => near.filter((person) => person.missing === key)
  // 보여 줄 사람이 있는 조건은 서버가 풀어 본 차례(기간 → 횟수 → 고객사 넓히기 → 나머지)대로 앞에, 나머지는 많이 나오는 것부터
  const turn = (key: string) => {
    const index = near.findIndex((person) => person.missing === key)
    return index < 0 ? near.length : index
  }
  const sorted = conditions.toSorted((a, b) => turn(a.key) - turn(b.key) || b.total - a.total)
  return (
    <section
      aria-label="조건 풀어 보기"
      className={cn('flex flex-col gap-3 rounded-xl border border-subtle bg-surface', className)}
    >
      <div className="flex flex-col gap-1">
        <p className="text-label-strong text-primary">
          {empty ? '조건을 모두 만족하는 사람이 없어요' : '조건이 하나만 안 맞는 사람'}
        </p>
        <p className="text-body-medium text-secondary">
          {guideOf(empty, Math.max(0, ...conditions.map(({ total }) => total)))}
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {sorted.map((condition) => (
          <li key={condition.key} className="flex max-w-full flex-col items-start gap-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRelax(condition)}
              className="flex max-w-full items-center gap-1.5 rounded-xl border border-subtle bg-surface py-1 pr-3 pl-2.5 text-left text-body-medium text-secondary transition-colors focus-visible:outline-2 focus-visible:outline-focus enabled:hover:border-strong enabled:hover:text-primary disabled:opacity-50"
            >
              <Icon name={condition.broader ? 'plus' : 'minus'} size={14} className="shrink-0" />
              <span className="min-w-0 break-words break-keep">{relaxLabel(condition)}</span>
              <span className="shrink-0 text-label-strong text-primary">
                {allPeriod && '전체 기간 '}
                {condition.total}명
              </span>
            </button>
            {peopleOf(condition.key).length > 0 && (
              // 넓은 화면(0명 결과)에서는 여러 칸, 좁은 오른쪽 패널에서는 한 줄씩
              <ul className="grid w-full grid-cols-[repeat(auto-fill,minmax(min(14rem,100%),1fr))] gap-1.5">
                {peopleOf(condition.key).map((person) => (
                  <li key={person.personId}>
                    <NearRow person={person} onOpen={onOpenPerson} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function NearRow({
  person,
  onOpen,
}: {
  person: NearPerson
  onOpen?: (person: NearPerson) => void
}) {
  const content = (
    <>
      <span className="flex w-full items-center gap-1.5">
        <span className="truncate text-small-strong text-primary">
          {person.personName ?? person.personId}
        </span>
        {/* 서버가 이력을 못 읽었을 때도 busy가 null이라, 이유가 있을 때만 투입 가능으로 봄 */}
        <WorkBadge busy={person.busy ?? (person.reasons ? person.busy : undefined)} />
      </span>
      <RankNotes reasons={person.reasons ?? []} weak={person.weak} busy={person.busy} />
    </>
  )
  const box = 'flex w-full flex-col gap-0.5 rounded-tile border border-subtle px-3 py-2 text-left'
  if (!onOpen) return <div className={box}>{content}</div>
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => onOpen(person)}
      className={cn(
        box,
        'transition-colors hover:border-brand-subtle hover:bg-brand-faint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus',
      )}
    >
      {content}
    </button>
  )
}
