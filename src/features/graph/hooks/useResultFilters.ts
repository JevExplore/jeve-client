import { useMemo, useState } from 'react'

import type { SearchResult } from '../types'
import { countActiveFilters, hiddenPeople } from '../utils/filter'

/**
 * 결과 화면 필터 — 처음엔 검색에 쓴 조건, 초기화하면 그 조건으로 돌아감
 * 역할 · 연차는 화면에서 바로 거르고 (hidden), 나머지 조건은 API가 나오면 다시 검색할 때 씀
 */
export function useResultFilters(result: SearchResult) {
  const [filters, setFilters] = useState(result.filters)
  const hidden = useMemo(() => hiddenPeople(result.people, filters), [result, filters])
  const people = useMemo(() => result.people.filter((p) => !hidden.has(p.id)), [result, hidden])

  return {
    filters,
    setFilters,
    reset: () => setFilters(result.filters),
    /** 필터에 맞지 않아 숨길 결과 인물 id */
    hidden,
    /** 필터에 맞는 결과 인물 */
    people,
    activeCount: countActiveFilters(filters),
  }
}
