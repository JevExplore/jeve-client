import { useState } from 'react'

import type { GraphFilter, PeriodFilter } from '../types'
import {
  defaultGraphFilter,
  emptyGraphFilter,
  hasPeriodFilter,
  type PeriodMode,
} from '../utils/graph-filter'

/** 처음 필터 — 기간 필터를 못 쓰는 결과(off)는 기간 없이 (#268, #264) */
const initialFilter = (questionPeriod: PeriodFilter | null, mode: PeriodMode): GraphFilter =>
  mode === 'off' ? emptyGraphFilter() : defaultGraphFilter(questionPeriod)

/**
 * 이어 물은 단계의 처음 필터 (#281). 앞 단계에서 고른 기간을 이어받음.
 * 기간 필터를 못 쓰는 결과(off)나 새 질문에 기간이 있는 결과는 넘기지 않음 (새 질문 기간이 우선)
 */
export const carriedFilter = (
  questionPeriod: PeriodFilter | null,
  mode: PeriodMode,
  carried: PeriodFilter | undefined,
): GraphFilter =>
  carried && mode !== 'off' && !(questionPeriod && hasPeriodFilter(questionPeriod))
    ? { ...emptyGraphFilter(), period: carried }
    : initialFilter(questionPeriod, mode)

/**
 * 결과 화면 필터 — 처음엔 칩은 다 켜고 기간은 최근 5년 (질문에 기간이 있으면 그 기간). 초기화하면 이 상태로 되돌림
 * @param questionPeriod 질문에서 뽑은 기간 (검색 응답 condition.period)
 * @param mode 기간 필터 방식. off면 기간 없이 시작
 * @param carried 앞 단계에서 고른 기간 (이어 묻기, #281). 초기화하면 이건 버리고 기본값으로
 * @param saved 이 단계를 전에 보던 필터 (다른 단계에 갔다 옴). 있으면 그대로 이어 씀
 * 칩 항목은 그래프에서 만들고 (useGraphExplorer의 facets), 여기서는 끈 값만 들고 있음
 */
export function useResultFilters(
  questionPeriod: PeriodFilter | null = null,
  mode: PeriodMode = 'legacy',
  carried?: PeriodFilter,
  saved?: GraphFilter,
) {
  const [filter, setFilter] = useState(() => saved ?? carriedFilter(questionPeriod, mode, carried))

  return {
    filter,
    setFilter,
    reset: () => setFilter(initialFilter(questionPeriod, mode)),
    /** 기간까지 모두 풂 — 답이 전부 필터에 가려졌을 때 '필터 모두 켜기' (기본 기간으로 되돌리면 그대로 가려질 수 있음) */
    clearAll: () => setFilter(emptyGraphFilter()),
  }
}
