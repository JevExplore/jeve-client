import { useParams } from 'react-router'

import { useHistoryStore } from '@/features/history'

/** User1 검색 결과 — TODO: Graph 메인 화면(#16)에서 그래프 · 인물 카드로 채움 */
export default function SearchResultPage() {
  const { questionId } = useParams()
  const record = useHistoryStore((state) => state.records.find((r) => r.id === questionId))

  return (
    <h1 className="p-8 text-title-page text-primary">
      {record?.question ?? '질문 기록을 찾을 수 없어요.'}
    </h1>
  )
}
