import { DropdownButton, Segmented, type SegmentedOption } from '@/common/components'
import { REVIEW_TYPE_LABEL } from '@/common/types/review'
import { cn } from '@/common/utils/cn'

import { LONG_WAIT_DAYS, type ReviewTab } from '../hooks/useReviewQueue'

interface ReviewToolbarProps {
  tab: ReviewTab
  onTabChange: (tab: ReviewTab) => void
  /** 탭 · 3일 이상 숫자. 목록을 처음 불러오는 중이면 null (숫자를 안 보이고 누를 수 없음) */
  counts: Record<ReviewTab | 'longWait', number> | null
  longWaitOnly: boolean
  onLongWaitChange: (on: boolean) => void
  /** 처음 불러오는 중이면 null (값을 안 보임) */
  averageConfidence: number | null
}

/** 표 위 — 유형 탭 · 필터 · 평균 확신도 */
export default function ReviewToolbar({
  tab,
  onTabChange,
  counts,
  longWaitOnly,
  onLongWaitChange,
  averageConfidence,
}: ReviewToolbarProps) {
  const tabs: SegmentedOption<ReviewTab>[] = [
    { value: 'all', label: '전체', count: counts?.all },
    { value: 'project', label: REVIEW_TYPE_LABEL.project, count: counts?.project },
    { value: 'role', label: REVIEW_TYPE_LABEL.role, count: counts?.role },
    { value: 'tech', label: REVIEW_TYPE_LABEL.tech, count: counts?.tech },
  ]

  return (
    // 처음 불러오는 중에는 모양만 보이고 누를 수 없음 (목록이 오면 화면을 새로 그려서 고른 값이 사라짐)
    <div inert={counts === null} className="flex items-center gap-2 pb-3">
      <Segmented aria-label="검토 유형" options={tabs} value={tab} onChange={onTabChange} />
      {/* TODO: 확신도 · 유형 필터 내용이 정해지면 드롭다운 연결 */}
      <DropdownButton label="확신도" />
      <DropdownButton label="유형" />
      <DropdownButton
        label={`${LONG_WAIT_DAYS}일 이상`}
        count={counts?.longWait ?? null}
        aria-pressed={longWaitOnly}
        onClick={() => onLongWaitChange(!longWaitOnly)}
        className={cn(longWaitOnly && 'border-brand bg-brand-subtle hover:bg-brand-subtle')}
      />
      {averageConfidence !== null && (
        <p className="ml-auto flex shrink-0 items-center gap-1.5 text-body">
          <span className="text-secondary">평균 확신도</span>
          <span className="text-body-strong text-primary">{averageConfidence}%</span>
        </p>
      )}
    </div>
  )
}
