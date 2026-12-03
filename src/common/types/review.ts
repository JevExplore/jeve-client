/** 검토 유형 (홈 · 검토 대기 · 처리 내역에서 함께 씀) */
export type ReviewType = 'project' | 'role' | 'tech'

export const REVIEW_TYPE_LABEL: Record<ReviewType, string> = {
  project: '고객사·프로젝트',
  role: '역할',
  tech: '기술',
}

/** 확신도 단계 — 높음 ≥80 · 중간 60–79 · 낮음 <60 (Figma Review Row v2) */
export type ConfidenceLevel = 'high' | 'medium' | 'low'

/** 화면에 보이는 반올림 퍼센트 기준 (79.6%는 80%로 보이니 높음 — 표시 · 필터가 어긋나지 않게) */
export function getConfidenceLevel(score: number): ConfidenceLevel {
  const shown = Math.round(score)
  if (shown >= 80) return 'high'
  if (shown >= 60) return 'medium'
  return 'low'
}

export const CONFIDENCE_LABEL: Record<ConfidenceLevel, string> = {
  high: '높음',
  medium: '중간',
  low: '낮음',
}

/** 확신도 점 색 (홈 신뢰도 막대와 같은 색) */
export const CONFIDENCE_DOT_CLASS: Record<ConfidenceLevel, string> = {
  high: 'bg-data-positive',
  medium: 'bg-data-caution',
  low: 'bg-data-negative',
}
