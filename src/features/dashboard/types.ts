import type { ReviewType } from '@/common/types/review'

/**
 * 정규화 진행률. unit이 cell이면 칸(건) 단위라 pending이 검토 대기 목록·유형별 대기와 같은 숫자,
 * row(기본)면 행 단위라 한 행에 카드가 여러 갈래로 뜨면 pendingCards가 더 큼 (옛 jev 응답)
 */
export interface NormalizationProgress {
  unit?: 'row' | 'cell'
  /** 작성자에게 수정을 요청해 둔 건 (cell 단위일 때만) */
  held?: number
  total: number
  autoConfirmed: number
  reviewed: number
  pending: number
  inProgress?: number
  /** 대기 카드 수 (갈래별). 위 값은 행 단위라 한 행에 카드가 여러 갈래로 뜨면 이 값이 더 큼. 검토 대기 목록·유형별 대기와 같은 단위 */
  pendingCards?: number
}

/** 신뢰도별 건수 */
export interface ConfidenceDistribution {
  high: number
  medium: number
  low: number
}

/** 전체 대기 기준 확신도 분포 · 최장 대기 일수 */
export interface PendingOverview {
  confidence: ConfidenceDistribution
  oldestDays: number | null
}

/** 유형별 검토 대기 */
export interface PendingByType {
  type: ReviewType
  label: string
  count: number
  /** 신뢰도별 건수 (갈래별 제공 시) */
  confidence?: ConfidenceDistribution
  /** 가장 오래 기다린 항목의 대기 일수 (갈래별 제공 시) */
  oldestDays?: number | null
}

/** 요일별 승인 건수 (월요일부터) */
export interface DailyApproval {
  dayLabel: string
  count: number
  isToday?: boolean
}

/** 반복되는 미매칭 표기에 대한 다음 행동 */
export type UnmatchedAction = 'assign-role' | 'add-to-dictionary' | 'check-context'

export interface RepeatedUnmatched {
  alias: string
  typeLabel: string
  count: number
  hint: string
  action: UnmatchedAction
}
