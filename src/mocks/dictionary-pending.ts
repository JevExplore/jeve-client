import type { PendingAlias } from '@/features/alias-dictionary/types'

// TODO: 검토에서 '사전에 추가'를 고른 별칭 API가 나오면 교체 (Figma User2 / 별칭 사전 예시)
export const MOCK_PENDING_ALIASES: PendingAlias[] = [
  { code: 'S0006', text: 'RFP 대응', fromReview: 'V0002-015' },
]
