import { useLocation } from 'react-router'

import { useDisplayName } from '@/common/hooks/useDisplayName'
import {
  QuestionComposer,
  RecentSearches,
  SearchGreeting,
  SuggestionChips,
  useAskQuestion,
} from '@/features/search'
import { MOCK_SUGGESTED_QUESTIONS, MOCK_USER } from '@/mocks/user'

/** Figma User1 / Home (67:76) — 인사 · 질문 입력 · 추천 질문 · 최근 검색 */
export default function UserHomePage() {
  const userName = useDisplayName(MOCK_USER.name)
  const ask = useAskQuestion()
  // '새 질문'을 누를 때마다 입력창을 새로 만들어 비우고 포커스
  const { key } = useLocation()

  return (
    <div className="flex flex-1 items-center justify-center px-8 py-10">
      <div className="flex w-180 max-w-full flex-col items-center gap-11">
        <SearchGreeting userName={userName} />
        <div className="flex w-full flex-col gap-3.5">
          <QuestionComposer key={key} onAsk={ask} />
          <SuggestionChips questions={MOCK_SUGGESTED_QUESTIONS} onAsk={ask} />
        </div>
        <RecentSearches />
      </div>
    </div>
  )
}
