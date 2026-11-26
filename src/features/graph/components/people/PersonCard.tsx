import { Badge } from '@/common/components'
import { cn } from '@/common/utils/cn'

import type { Person } from '../../types'
import { careerLabel, historyLabel, roleLabel } from '../../utils/person'

interface PersonCardProps {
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

/** Figma Person Card (81:59 기본 · 81:73 선택) — 아래 결과 줄의 인물 카드 */
export default function PersonCard({
  person,
  businessName,
  selected,
  dimmed = false,
  onOpen,
  onHoverChange,
}: PersonCardProps) {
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
        'flex h-full w-full flex-col items-start gap-3 rounded-lg bg-surface p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        dimmed && 'opacity-40',
        selected
          ? 'border-thick border-brand shadow-selected'
          : 'border border-subtle hover:border-strong',
      )}
    >
      <span className="flex w-full flex-col gap-px">
        <span className="truncate text-label-button text-primary">{person.name}</span>
        <span className="truncate text-small text-secondary">{careerLabel(person)}</span>
      </span>
      <span className="w-full truncate text-body-medium text-primary">
        {roleLabel(person, businessName)}
      </span>
      {/* 한 줄만 보이고 넘치는 기술은 가림 (Figma Tags 높이 20) */}
      <span className="flex h-5 w-full flex-wrap gap-1.5 overflow-hidden">
        {person.skills.map((skill) => (
          <Badge key={skill} className="px-2 py-0.75">
            {skill}
          </Badge>
        ))}
      </span>
      <span className="w-full truncate text-caption text-placeholder">{historyLabel(person)}</span>
    </button>
  )
}
