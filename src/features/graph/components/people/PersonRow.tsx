import { Avatar } from '@/common/components'
import { cn } from '@/common/utils/cn'

import type { Person } from '../../types'
import { careerLabel, roleLabel } from '../../utils/person'

interface PersonRowProps {
  person: Person
  businessName: string
  selected: boolean
  /** 질의 답에 들지 않음 — 흐리게 */
  dimmed?: boolean
  /** 누르면 그 사람을 고르고 상세 모달을 엶 */
  onOpen: () => void
  /** 마우스를 올리거나 포커스하면 그래프에 말풍선 */
  onHoverChange: (hovered: boolean) => void
}

/** Figma 오른쪽 패널 · 결과 인물 줄 (480:6915) — 이름 · 연차, 사업 역할 · 대표 기술 */
export default function PersonRow({
  person,
  businessName,
  selected,
  dimmed = false,
  onOpen,
  onHoverChange,
}: PersonRowProps) {
  const [topSkill] = person.skills

  return (
    <button
      type="button"
      aria-current={selected || undefined}
      aria-haspopup="dialog"
      onClick={onOpen}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      onFocus={() => onHoverChange(true)}
      onBlur={() => onHoverChange(false)}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-tile border px-2.5 py-2.25 text-left transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus',
        dimmed && 'opacity-40',
        selected
          ? 'border-brand bg-brand-subtle'
          : // 마우스를 올리면 고른 줄보다 옅은 빨강
            'border-subtle bg-surface hover:border-brand-subtle hover:bg-brand-faint',
      )}
    >
      <Avatar name={person.name} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-baseline gap-1.5">
          <span className="shrink-0 text-label-strong text-primary">{person.name}</span>
          <span className="truncate text-caption text-placeholder">{careerLabel(person)}</span>
        </span>
        <span className="truncate text-small text-secondary">
          {[roleLabel(person, businessName), topSkill].filter(Boolean).join(' · ')}
        </span>
      </span>
    </button>
  )
}
