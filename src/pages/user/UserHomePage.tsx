import { useLocation } from 'react-router'

import { useDisplayName } from '@/common/hooks/useDisplayName'
import {
  ExampleQuestions,
  QuestionComposer,
  RecentSearches,
  SearchEndNotice,
  SearchGreeting,
  useAskQuestion,
} from '@/features/search'

function UserHomeContent() {
  const userName = useDisplayName('사용자')
  const { ask, pending, endState, errorMessage, clearError } = useAskQuestion()

  return (
    <div className="flex flex-1 items-center justify-center px-8 py-10">
      <div className="flex w-180 max-w-full flex-col items-center gap-11">
        <SearchGreeting userName={userName} />
        <div className="flex w-full flex-col gap-3">
          <QuestionComposer onAsk={ask} pending={pending} onDraftChange={clearError} />
          {!endState && (
            <ExampleQuestions
              title="이렇게 물어보세요"
              onPick={(example) => void ask(example)}
              disabled={pending}
              className="px-1"
            />
          )}
          {endState && (
            <SearchEndNotice
              {...endState}
              onExample={(example) => void ask(example)}
              disabled={pending}
            />
          )}
          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-subtle bg-subtle px-4 py-3 text-body-medium text-primary"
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
