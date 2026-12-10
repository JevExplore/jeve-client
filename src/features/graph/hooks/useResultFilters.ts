import { useState } from 'react'

import type { GraphFilter, PeriodFilter } from '../types'
import { defaultGraphFilter, emptyGraphFilter, type PeriodMode } from '../utils/graph-filter'

/** 처음 필터 — 기간 필터를 못 쓰는 결과(off)는 기간 없이 (#268, #264) */
const initialFilter = (questionPeriod: PeriodFilter | null, mode: PeriodMode): GraphFilter =>
  mode === 'off' ? emptyGraphFilter() : defaultGraphFilter(questionPeriod)

/**
 * 결과 화면 필터 — 처음엔 칩은 다 켜고 기간은 최근 5년 (질문에 기간이 있으면 그 기간). 초기화하면 이 상태로 되돌림
 * @param questionPeriod 질문에서 뽑은 기간 (검색 응답 condition.period)
 * @param mode 기간 필터 방식. off면 기간 없이 시작
 * 칩 항목은 그래프에서 만들고 (useGraphExplorer의 facets), 여기서는 끈 값만 들고 있음
 */
export function useResultFilters(
  questionPeriod: PeriodFilter | null = null,
  mode: PeriodMode = 'legacy',
) {
  const [filter, setFilter] = useState(() => initialFilter(questionPeriod, mode))

  return {
    filter,
    setFilter,
    reset: () => setFilter(initialFilter(questionPeriod, mode)),
    /** 기간까지 모두 풂 — 답이 전부 필터에 가려졌을 때 '필터 모두 켜기' (기본 기간으로 되돌리면 그대로 가려질 수 있음) */
    clearAll: () => setFilter(emptyGraphFilter()),
  }
}
