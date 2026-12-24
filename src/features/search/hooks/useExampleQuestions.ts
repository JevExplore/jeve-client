import { useQuery } from '@tanstack/react-query'

import { searchQueries } from '@/api/query-keys'
import { useQuerySession } from '@/common/hooks/useQuerySession'

import { EXAMPLE_QUESTIONS } from '../components/end-guides'

/** 예시 질문 — 데이터에 있는 이름으로 서버가 만든 것. 못 받으면 어느 데이터에나 있을 만한 것으로. 받는 중이면 빈 목록 */
export function useExampleQuestions(): readonly string[] {
  const { data, isPending } = useQuery(searchQueries.examples(useQuerySession()))
  if (isPending) return []
  return data?.length ? data : EXAMPLE_QUESTIONS
}
