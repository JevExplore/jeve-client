import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import { historyQueries } from '@/api/query-keys'
import { isPeriodUnavailable } from '@/api/search'
import { useQuerySession } from '@/common/hooks/useQuerySession'

import type { PeriodFilter, SearchResult } from '../types'
import { toGraphSearchResult } from '../utils/from-search-response'
import {
  hasPeriodFilter,
  periodModeOf,
  presetKeyOf,
  presetPeriodRule,
  reopenRange,
  type PeriodRule,
} from '../utils/graph-filter'

/** 직접 고른 기간을 다시 열 때 쓰는 질문 기록 단계 */
export interface PeriodSource {
  historyId: string
  step: number
}

const NO_RANGE = { from: '', to: '' }

/**
 * 기간 필터의 서버 결과 (#268)
 * - 전체 · 최근 1/3/5년: 처음 응답의 periods로 바로 바꿈 (그 기간 결과 인물만 남김)
 * - 직접 고른 기간, 또는 시간 안에 못 만든 프리셋: 다시 열기 API에 from, to를 실어 받은 결과로 바꿈
 * 기록이 없어 다시 열 수 없으면(source 없음) 예전처럼 화면에서 거름
 */
export function usePeriodResults(
  result: SearchResult,
  period: PeriodFilter,
  source?: PeriodSource,
) {
  const querySession = useQuerySession()
  const mode = periodModeOf(result)
  const preset = mode === 'server' ? presetKeyOf(period) : null
  const presetResult = preset ? (result.periods?.[preset] ?? null) : null
  const range =
    mode === 'server' && hasPeriodFilter(period) && !presetResult ? reopenRange(period) : null

  const query = useQuery({
    ...historyQueries.periodResult(
      querySession,
      source?.historyId ?? '',
      source?.step ?? 1,
      range ?? NO_RANGE,
    ),
    enabled: range !== null && source !== undefined,
  })
  const response = range && source ? query.data : undefined
  const fetched = useMemo(() => (response ? toGraphSearchResult(response) : null), [response])

  const periodRule = useMemo<PeriodRule | undefined>(() => {
    if (mode !== 'server') return undefined
    // 사람 id가 그 기간 전부일 때만 사람으로 거름. 잘렸으면 101번째부터가 빠지지 않게 참여 선 기준으로만
    if (presetResult) return presetPeriodRule(presetResult)
    if (!range) return { people: null }
    // 받은 결과가 그 기간 결과라 사람은 안 거름. 그 기간에 맞는 사람이 없으면(그릴 그래프 없음) 다 숨김
    if (response) return { people: fetched ? null : new Set<string>() }
    return undefined // 기다리는 중이거나 다시 열 수 없음 — 예전처럼 화면에서 거름
  }, [mode, presetResult, range, response, fetched])

  const unavailable = isPeriodUnavailable(query.error)
  return {
    mode,
    /** 그릴 결과 — 직접 고른 기간이면 서버가 다시 만든 결과 */
    shown: fetched ?? result,
    /** 고른 프리셋 기간의 순서와 이유. 직접 고른 기간이면 shown이 이미 그 기간 것이라 null */
    preset: presetResult,
    periodRule,
    loading: range !== null && source !== undefined && query.isFetching,
    /** 기간을 골라 다시 열 수 없는 결과 (SEARCH4092) */
    unavailable,
    failed: query.isError && !unavailable,
    /** 이어 묻기에 쓸 세션 — 직접 고른 기간으로 다시 연 결과면 그 새 세션 */
    sessionId: response?.sessionId ?? null,
  }
}
