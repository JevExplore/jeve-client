import { useState } from 'react'

import { emptyGraphFilter } from '../utils/graph-filter'

/**
 * 결과 화면 필터 — 처음엔 다 켜짐. 초기화하면 다시 다 켬
 * 칩 항목은 그래프에서 만들고 (useGraphExplorer의 facets), 여기서는 끈 값만 들고 있음
 */
export function useResultFilters() {
  const [filter, setFilter] = useState(emptyGraphFilter)

  return {
    filter,
    setFilter,
    reset: () => setFilter(emptyGraphFilter()),
  }
}
