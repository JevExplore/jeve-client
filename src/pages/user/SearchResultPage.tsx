import { Navigate, useLocation, useNavigationType, useParams } from 'react-router'

import { SearchResultView } from '@/features/graph'
import { useHistoryStore } from '@/features/history'
import { MOCK_CLIENT_OPTIONS, MOCK_SEARCH_RESULT } from '@/mocks/search-result'
import { PATHS } from '@/router/paths'

/** User1 검색 결과 — 관계 그래프 · 필터 · 결과 인물 (Figma User1 / Main) */
export default function SearchResultPage() {
  const { questionId } = useParams()
  const record = useHistoryStore((state) => state.records.find((r) => r.id === questionId))
  const fromLogin = (useLocation().state as { fromLogin?: boolean } | null)?.fromLogin === true
  // 로그인 가드는 replace로 보냄. 뒤로·앞으로 가기(POP)로 같은 기록에 다시 와도 state는 남아서 그때는 안 보냄
  const navigationType = useNavigationType()

  // 다른 탭 로그아웃으로 기록이 비워진 뒤 다시 로그인해서 돌아온 경우. 없는 결과 대신 검색 첫 화면으로
  if (!record && fromLogin && navigationType === 'REPLACE')
    return <Navigate to={PATHS.USER_HOME} replace />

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
      result={MOCK_SEARCH_RESULT}
      clientOptions={MOCK_CLIENT_OPTIONS}
    />
  )
}
