import { workUntil } from './work-status'

interface RankNotesProps {
  /** 추천 이유 (두 개까지) */
  reasons: readonly string[]
  /** 약한 점 */
  weak?: string | null
  /** 지금 하는 일 ("2027-03까지 투입 예정") */
  busy?: string | null
}

/** 사람 이름 아래에 붙는 추천 이유 · 약한 점 · 지금 하는 일이 끝나는 때. 하나도 없으면 아무것도 안 보임. 투입 중인지는 이름 옆 WorkBadge로 */
export default function RankNotes({ reasons, weak, busy }: RankNotesProps) {
  const until = workUntil(busy)
  if (reasons.length === 0 && !weak && !until) return null
  return (
    <span className="flex w-full flex-col gap-0.5 text-caption break-keep text-secondary">
      {reasons.map((reason) => (
        <span key={reason}>{reason}</span>
      ))}
      {weak && <span className="text-status-warning">약한 점 · {weak}</span>}
      {until && <span className="text-placeholder">{until} 투입 중</span>}
    </span>
  )
}
