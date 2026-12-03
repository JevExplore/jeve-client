import type { Person } from '../../types'
import { careerLabel, roleLabel } from '../../utils/person'

interface PersonTooltipProps {
  person: Person
  businessName: string
  /** 맨 아래 안내 (예: 고른 사람이면 다시 누르면 상세) */
  hint?: string
}

/** Figma Graph Node / Person 말풍선 (86:42) — 남색 바탕에 간단한 인적사항 */
export default function PersonTooltip({ person, businessName, hint }: PersonTooltipProps) {
  const career = person.grade ? `${careerLabel(person)} · ${person.grade}` : careerLabel(person)
  const roles = roleLabel(person, businessName)
  const roleLine = roles ? (person.phases ? `${roles} (${person.phases})` : roles) : ''

  return (
    <div className="flex max-w-67 flex-col gap-0.75 rounded-popover bg-selected px-3.5 py-2.75 whitespace-nowrap shadow-tooltip">
      <p className="truncate text-label-strong text-on-brand">{person.name}</p>
      <p className="truncate text-small text-on-brand/85">{career}</p>
      {(roleLine || person.skills.length > 0) && <hr className="border-on-brand/18" />}
      {roleLine && <p className="truncate text-small-medium text-on-brand">{roleLine}</p>}
      {person.skills.length > 0 && (
        <p className="truncate text-small text-on-brand/85">주 기술 · {person.skills.join(', ')}</p>
      )}
      {hint && <p className="pt-1 text-caption-strong text-on-brand">{hint}</p>}
    </div>
  )
}
