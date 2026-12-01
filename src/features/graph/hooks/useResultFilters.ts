import { useMemo, useState } from 'react'

import type { SearchResult } from '../types'
import { countOff, emptyGraphFilter } from '../utils/graph-filter'

/**
 * 결과 화면 필터 — 처음엔 다 켜짐 (기간은 검색에 쓴 기간). 초기화하면 다시 다 켬
 * 칩 항목은 그래프에서 만들고 (useGraphExplorer의 facets), 여기서는 끈 값만 들고 있음
 */
export function useResultFilters(result: SearchResult) {
  const initial = useMemo(() => emptyGraphFilter(result.condition.period), [result])
  const [filter, setFilter] = useState(initial)

  return {
    filter,
    setFilter,
    reset: () => setFilter(initial),
    /** 꺼 둔 값 수 */
    offCount: countOff(filter),
  }
}
