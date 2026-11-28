import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { decideReview, getOpenReviews, type ReviewDecision } from '@/api/reviews'
import { useAuthStore } from '@/common/stores/auth-store'

import { toReviewItem } from '../adapter'
import type { ReviewItem } from '../types'

export const OPEN_REVIEWS_KEY = ['admin', 'reviews', 'open'] as const

/**
 * 열린 검토 카드 (검토 대기 화면, 사이드바 개수가 같이 씀).
 * 키에 계정을 넣어서 같은 탭에서 다른 관리자로 바꿔 로그인하면 앞 계정 캐시를 안 씀
 */
export function useOpenReviews() {
  const accountId = useAuthStore((state) => state.accountId)
  return useQuery({
    queryKey: [...OPEN_REVIEWS_KEY, accountId],
    queryFn: getOpenReviews,
    select: (cards) => cards.map((card) => toReviewItem(card)),
  })
}

/**
 * 결정 보내기. 성공하면 목록을 다시 받음 (사이드바 개수 포함). 화면을 떠나도 훅 수준 콜백이라 실행됨.
 * 표에서 행이 접히는 모습은 화면 쪽 onSuccess가 처리
 */
export function useDecideReview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ item, decision }: { item: ReviewItem; decision: ReviewDecision }) =>
      decideReview(item.taskId, decision),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: OPEN_REVIEWS_KEY }),
  })
}
