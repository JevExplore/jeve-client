import { useMutation, useQuery } from '@tanstack/react-query'

import { decideReview, getOpenReviews, type ReviewDecision } from '@/api/reviews'

import { toReviewItem } from '../adapter'
import type { ReviewItem } from '../types'

export const OPEN_REVIEWS_KEY = ['admin', 'reviews', 'open'] as const

/** 열린 검토 카드 (검토 대기 화면, 사이드바 개수가 같이 씀) */
export function useOpenReviews() {
  return useQuery({
    queryKey: OPEN_REVIEWS_KEY,
    queryFn: getOpenReviews,
    select: (cards) => cards.map((card) => toReviewItem(card)),
  })
}

export function useDecideReview() {
  return useMutation({
    mutationFn: ({ item, decision }: { item: ReviewItem; decision: ReviewDecision }) =>
      decideReview(item.taskId, decision),
  })
}
