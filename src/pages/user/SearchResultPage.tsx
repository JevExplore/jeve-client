import { useParams } from 'react-router'

import { SearchResultView } from '@/features/graph'
import { useHistoryStore } from '@/features/history'
import { MOCK_CLIENT_OPTIONS, MOCK_SEARCH_RESULT } from '@/mocks/search-result'

/** User1 검색 결과 — 관계 그래프 · 필터 · 결과 인물 (Figma User1 / Main) */
export default function SearchResultPage() {
  const { questionId } = useParams()
  const record = useHistoryStore((state) => state.records.find((r) => r.id === questionId))

  if (!record) {
    return (
      <p className="flex flex-1 items-center justify-center text-body-lead text-placeholder">
        질문 기록을 찾을 수 없어요.
      </p>
    )
  }

  // TODO: 검색 API가 나오면 질문 id로 결과를 불러옴 (지금은 모든 질문에 같은 목업)
  return (
    <SearchResultView
      key={record.id}
      question={record.question}
      askedAt={record.askedAt}
      result={MOCK_SEARCH_RESULT}
      clientOptions={MOCK_CLIENT_OPTIONS}
    />
  )
}
