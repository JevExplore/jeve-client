import { Checkbox } from '@/common/components'
import { cn } from '@/common/utils/cn'
import { RankNotes, WorkBadge } from '@/features/search'

import type { Person } from '../../types'
import { careerLabel } from '../../utils/person'

interface PersonRowProps {
  person: Person
  selected: boolean
  /** 질의 답에 들지 않음 — 흐리게 */
  dimmed?: boolean
  /** 누르면 그 사람을 고르고 상세 모달을 엶 (이미 고른 사람도) */
  onOpen: () => void
  /** 마우스를 올리거나 포커스하면 그래프에 말풍선 */
  onHoverChange: (hovered: boolean) => void
  /** 비교에 담기 체크박스 */
  compare: { checked: boolean; disabled: boolean; onToggle: () => void }
}

/** 오른쪽 패널 · 결과 인물 줄 — 이름과 투입 상태, 오른쪽에 역할 · 연차. 추천순이면 아래에 이유 · 약한 점 */
export default function PersonRow({
  person,
  selected,
  dimmed = false,
  onOpen,
  onHoverChange,
  compare,
}: PersonRowProps) {
  const roles = person.roles.join(', ')
  const career = careerLabel(person)

  return (
    <div className="flex items-center gap-2">
      <Checkbox
        aria-label={`${person.name} 비교에 담기`}
        checked={compare.checked}
        disabled={compare.disabled}
        onChange={compare.onToggle}
        className="relative has-disabled:cursor-not-allowed has-disabled:opacity-40"
      />
      <button
        type="button"
        aria-current={selected || undefined}
        aria-haspopup="dialog"
        onClick={onOpen}
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
        onFocus={() => onHoverChange(true)}
        onBlur={() => onHoverChange(false)}
        // 마우스를 올리면 고른 줄보다 옅은 빨강
        className={cn(
          'flex min-w-0 flex-1 flex-col gap-0.5 rounded-tile border px-3 py-2 text-left transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus',
          dimmed && 'opacity-40',
          selected
            ? 'border-brand bg-brand-subtle'
            : 'border-subtle bg-surface hover:border-brand-subtle hover:bg-brand-faint',
        )}
      >
        <span className="flex w-full items-center gap-1.5">
          <span className="max-w-1/2 shrink-0 truncate text-small-strong text-primary">
            {person.name}
          </span>
          <WorkBadge busy={person.busy} />
          {/* 자리가 모자라면 역할부터 줄이고 연차는 남김 */}
          <span
            className="ml-auto flex min-w-0 overflow-hidden pl-1.5 text-caption text-secondary"
            title={[roles, career].filter(Boolean).join(' · ')}
          >
            {roles && <span className="min-w-0 truncate">{roles}</span>}
            <span className="shrink-0 whitespace-pre">
              {roles && ' · '}
              {career}
            </span>
          </span>
        </span>
        <RankNotes reasons={person.reasons ?? []} weak={person.weak} busy={person.busy} />
      </button>
    </div>
  )
}
