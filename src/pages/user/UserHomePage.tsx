import { useLocation } from 'react-router'

import { useDisplayName } from '@/common/hooks/useDisplayName'
import {
  QuestionComposer,
  RecentSearches,
  SearchEndNotice,
  SearchGreeting,
  useAskQuestion,
} from '@/features/search'

function UserHomeContent() {
  const userName = useDisplayName('사용자')
  const { ask, pending, endState, errorMessage, clearFeedback } = useAskQuestion()

  return (
    <div className="flex flex-1 items-center justify-center px-8 py-10">
      <div className="flex w-180 max-w-full flex-col items-center gap-11">
        <SearchGreeting userName={userName} />
        <div className="flex w-full flex-col gap-3">
          <QuestionComposer onAsk={ask} pending={pending} onDraftChange={clearFeedback} />
          {endState && (
            <SearchEndNotice
              question={endState.question}
              guide={endState.guide}
              notFound={endState.notFound}
            />
          )}
          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-subtle bg-brand-subtle px-4 py-3 text-body-medium text-brand"
            >
              {errorMessage}
            </p>
          )}
        </div>
        <RecentSearches />
      </div>
    </div>
  )
}

/** Figma User1 / Home (67:76) — 인사 · 질문 입력 · 최근 검색. '새 질문'마다 리마운트해 진행 중인 요청을 취소 */
export default function UserHomePage() {
  const { key } = useLocation()
  return <UserHomeContent key={key} />
}
