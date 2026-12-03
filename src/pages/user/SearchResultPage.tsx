import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'

import { getApiErrorCode, getApiErrorMessage } from '@/api/response'
import { reopenSearchHistory, tryConvertToGraphSearchResult } from '@/api/search'
import { useQuerySession } from '@/common/hooks/useQuerySession'
import { SearchResultView } from '@/features/graph'
import { useHistoryStore } from '@/features/history'
import {
  LiveSearchResultView,
  SearchEndNotice,
  useAskQuestion,
  useSearchSessionStore,
} from '@/features/search'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** User1 검색 결과 — 실시간 검색 결과 · 관계 그래프(evidence 제공 시) · 저장된 기록 다시 열기 */
export default function SearchResultPage() {
  const { questionId } = useParams()
  const querySession = useQuerySession()
  const record = useHistoryStore((state) => state.records.find((r) => r.id === questionId))
  const cachedSession = useSearchSessionStore((state) =>
    questionId ? state.sessions[questionId] : undefined,
  )
  const setInitialTurn = useSearchSessionStore((state) => state.setInitialTurn)
  const { ask, pending: rerunPending, endState, errorMessage } = useAskQuestion()

  const canReopen = Boolean(questionId && !cachedSession && UUID_PATTERN.test(questionId))

  const reopenQuery = useQuery({
    queryKey: [
      'search',
      'history-result',
      querySession.accountId,
      querySession.version,
      questionId,
    ] as const,
    queryFn: async ({ signal }) => {
      const response = await reopenSearchHistory(questionId!, signal)
      setInitialTurn(questionId!, questionId!, {
        question: record?.question ?? '',
        askedAt: record?.askedAt ?? new Date().toISOString(),
        response,
      })
      return response
    },
    enabled: canReopen,
    retry: false,
    staleTime: 0,
  })

  if (cachedSession) {
    const firstTurn = cachedSession.turns[0]
    const latestTurn = cachedSession.turns[cachedSession.turns.length - 1]
    const graphResult = tryConvertToGraphSearchResult(latestTurn.response)
    if (graphResult) {
      return (
        <SearchResultView
          key={cachedSession.key}
          question={record?.question || firstTurn.question}
          askedAt={record?.askedAt || firstTurn.askedAt}
          result={graphResult}
        />
      )
    }
    return <LiveSearchResultView key={cachedSession.key} session={cachedSession} />
  }

  if (!questionId) {
    return (
      <p className="flex flex-1 items-center justify-center text-body-lead text-placeholder">
        질문 기록을 찾을 수 없어요.
      </p>
    )
  }

  if (canReopen && reopenQuery.isPending) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 py-10 text-body-lead text-placeholder">
        <span
          aria-hidden="true"
          className="size-6 animate-spin rounded-full border-2 border-brand border-t-transparent"
        />
        <p>저장된 검색 결과를 불러오고 있어요…</p>
      </div>
    )
  }

  if (canReopen && reopenQuery.isError) {
    const code = getApiErrorCode(reopenQuery.error)
    if (code === 'SEARCH4043') {
      return (
        <p className="flex flex-1 items-center justify-center text-body-lead text-placeholder">
          질문 기록을 찾을 수 없어요.
        </p>
      )
    }

    const isUnavailableReplay = code === 'SEARCH4091'
    const fallbackNotice = isUnavailableReplay
      ? '저장된 실행 쿼리가 없어 이전 결과를 바로 다시 열 수 없어요. 아래 버튼으로 새 검색을 실행해 주세요.'
      : (getApiErrorMessage(reopenQuery.error) ?? '저장된 검색 결과를 불러오지 못했어요.')

    return (
      <div className="flex flex-1 items-center justify-center px-8 py-10">
        <div className="rounded-2xl flex w-150 max-w-full flex-col gap-4 border border-subtle bg-surface p-6">
          <div className="flex flex-col gap-1.5">
            <span className="text-label-nav text-placeholder">저장된 질문 기록</span>
            <h1 className="text-title-page text-primary">{record?.question ?? '이전 검색 기록'}</h1>
            {record?.resultCount !== undefined && (
              <span className="text-body-medium text-secondary">
                이전 결과 {record.resultCount}건
              </span>
            )}
          </div>
          <p className="text-body-medium leading-relaxed text-secondary">{fallbackNotice}</p>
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
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {record && (
              <button
                type="button"
                disabled={rerunPending}
                onClick={() => void ask(record.question)}
                className="rounded-lg bg-action-primary px-4 py-2 text-label-strong text-on-brand transition-colors hover:bg-action-primary-hover disabled:opacity-60"
              >
                {rerunPending ? '검색 중…' : '새 검색으로 다시 실행'}
              </button>
            )}
            {!isUnavailableReplay && (
              <button
                type="button"
                disabled={reopenQuery.isFetching}
                onClick={() => void reopenQuery.refetch()}
                className="rounded-lg border border-subtle bg-surface px-4 py-2 text-label-strong text-secondary transition-colors hover:border-strong hover:text-primary disabled:opacity-60"
              >
                다시 불러오기
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <p className="flex flex-1 items-center justify-center text-body-lead text-placeholder">
      질문 기록을 찾을 수 없어요.
    </p>
  )
}
