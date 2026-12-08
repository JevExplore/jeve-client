import { useState } from 'react'

import type { PeriodFilter } from '../types'
import { defaultGraphFilter, emptyGraphFilter } from '../utils/graph-filter'

/**
 * 결과 화면 필터 — 처음엔 칩은 다 켜고 기간은 최근 5년 (질문에 기간이 있으면 그 기간). 초기화하면 이 상태로 되돌림
 * @param questionPeriod 질문에서 뽑은 기간 (검색 응답 condition.period)
 * 칩 항목은 그래프에서 만들고 (useGraphExplorer의 facets), 여기서는 끈 값만 들고 있음
 */
export function useResultFilters(questionPeriod: PeriodFilter | null = null) {
  const [filter, setFilter] = useState(() => defaultGraphFilter(questionPeriod))

  return {
    filter,
    setFilter,
    reset: () => setFilter(defaultGraphFilter(questionPeriod)),
    /** 기간까지 모두 풂 — 답이 전부 필터에 가려졌을 때 '필터 모두 켜기' (기본 기간으로 되돌리면 그대로 가려질 수 있음) */
    clearAll: () => setFilter(emptyGraphFilter()),
  }
}
