import { Badge } from '@/common/components'

interface WorkBadgeProps {
  /** 지금 하는 일. null이면 투입 중이 아님, 없으면 아직 모름 */
  busy?: string | null
}

/** 투입 중 · 투입 가능 배지 — 결과 목록, 비교표, 비슷한 인재, 상세가 같이 씀. 모르면 아무것도 안 보여 줌 */
export default function WorkBadge({ busy }: WorkBadgeProps) {
  if (busy === undefined) return null
  return <Badge tone={busy ? 'warning' : 'success'}>{busy ? '투입 중' : '투입 가능'}</Badge>
}
