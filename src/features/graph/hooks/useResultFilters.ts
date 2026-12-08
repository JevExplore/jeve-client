import { useState } from 'react'

import { defaultGraphFilter, emptyGraphFilter } from '../utils/graph-filter'

/**
 * 결과 화면 필터 — 처음엔 칩은 다 켜고 기간은 최근 5년. 초기화하면 이 상태로 되돌림
 * 칩 항목은 그래프에서 만들고 (useGraphExplorer의 facets), 여기서는 끈 값만 들고 있음
 */
export function useResultFilters() {
  const [filter, setFilter] = useState(defaultGraphFilter)

  return {
    filter,
    setFilter,
    reset: () => setFilter(defaultGraphFilter()),
    /** 기간까지 모두 풂 — 답이 전부 필터에 가려졌을 때 '필터 모두 켜기' (기본 기간으로 되돌리면 그대로 가려질 수 있음) */
    clearAll: () => setFilter(emptyGraphFilter()),
  }
}
