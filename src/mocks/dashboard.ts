import type {
  DailyApproval,
  NormalizationProgress,
  PendingByType,
  RepeatedUnmatched,
} from '@/features/dashboard/types'

// TODO: 관리자 홈 API가 나오면 교체 (Figma 홈 v2 – 색 · 오렌지의 예시 값)

export const MOCK_PROGRESS: NormalizationProgress = {
  total: 3912,
  autoConfirmed: 3560,
  reviewed: 329,
  pending: 23,
}

export const MOCK_PENDING_BY_TYPE: PendingByType[] = [
  {
    type: 'project',
    label: '고객사·프로젝트',
    count: 9,
    confidence: { high: 3, medium: 4, low: 2 },
    oldestDays: 4,
  },
  {
    type: 'role',
    label: '역할',
    count: 8,
    confidence: { high: 1, medium: 3, low: 4 },
    oldestDays: 3,
  },
  {
    type: 'tech',
    label: '기술',
    count: 6,
    confidence: { high: 2, medium: 3, low: 1 },
    oldestDays: 2,
  },
]

export const MOCK_WEEKLY_APPROVALS: DailyApproval[] = [
  { dayLabel: '월', count: 34 },
  { dayLabel: '화', count: 41 },
  { dayLabel: '수', count: 28 },
  { dayLabel: '목', count: 45 },
  { dayLabel: '금', count: 39 },
  { dayLabel: '토', count: 12 },
  { dayLabel: '일', count: 37, isToday: true },
]

export const MOCK_REPEATED_UNMATCHED: RepeatedUnmatched[] = [
  {
    alias: 'Architect',
    typeLabel: '역할',
    count: 6,
    hint: 'AA · TA · DA 중 선택',
    action: 'assign-role',
  },
  { alias: '팀장', typeLabel: '역할', count: 4, hint: 'PL · PM 중 선택', action: 'assign-role' },
  {
    alias: 'k8s',
    typeLabel: '기술',
    count: 3,
    hint: 'S0116 Kubernetes',
    action: 'add-to-dictionary',
  },
  {
    alias: 'SK',
    typeLabel: '고객사',
    count: 3,
    hint: '그룹 · 법인 구분 필요',
    action: 'check-context',
  },
  {
    alias: '제안 PM',
    typeLabel: '역할',
    count: 2,
    hint: 'PM · 제안 담당 중 선택',
    action: 'check-context',
  },
]
