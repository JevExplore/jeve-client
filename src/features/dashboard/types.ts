import type { ReviewType } from '@/common/types/review'

/** 정규화 진행률 (행 기준) */
export interface NormalizationProgress {
  total: number
  autoConfirmed: number
  reviewed: number
  pending: number
}

/** 유형별 검토 대기 */
export interface PendingByType {
  type: ReviewType
  label: string
  count: number
  /** 신뢰도별 건수 */
  confidence: { high: number; medium: number; low: number }
  /** 가장 오래 기다린 항목의 대기 일수 */
  oldestDays: number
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
