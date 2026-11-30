import { Segmented } from '@/common/components'

import { CRITERIA_HINT, CRITERIA_OPTIONS, LEVEL_OPTIONS, ROLE_OPTIONS } from '../../constants'
import type { Filters } from '../../types'
import ChipGroup from './ChipGroup'
import ClientChips from './ClientChips'
import FilterSection from './FilterSection'
import PeriodRange from './PeriodRange'

interface FilterContentProps {
  filters: Filters
  /** 최신 값을 받아 바꾸는 함수로 넘김 (연달아 눌러도 앞의 변경을 덮어쓰지 않게) */
  onChange: (update: (prev: Filters) => Filters) => void
  /** 처음 검색한 조건으로 되돌림 */
  onReset: () => void
  /** 걸려 있는 조건 수 */
  activeCount: number
  clientOptions: string[]
}

/** Figma Filter Panel (82:375) 내용 — 적용한 조건 · 검색 기준 · 역할 · 연차 · 고객사 · 기간 (머리는 ResultSidePanel) */
export default function FilterContent({
  filters,
  onChange,
  onReset,
  activeCount,
  clientOptions,
}: FilterContentProps) {
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    onChange((prev) => ({ ...prev, [key]: value }))

  return (
    <div className="flex flex-col gap-5.5">
      <div className="flex items-center justify-between">
        <p className="text-small text-placeholder">적용한 조건 {activeCount}개</p>
        <button
          type="button"
          onClick={onReset}
          className="rounded-xs text-small-medium text-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-focus"
        >
          초기화
        </button>
      </div>

      <FilterSection title="검색 기준">
        <Segmented
          size="small"
          aria-label="검색 기준"
          options={CRITERIA_OPTIONS}
          value={filters.criteria}
          onChange={(criteria) => set('criteria', criteria)}
          className="w-full"
        />
        <p className="truncate text-caption text-placeholder">{CRITERIA_HINT[filters.criteria]}</p>
      </FilterSection>

      <FilterSection title="역할">
        <ChipGroup
          aria-label="역할"
          options={ROLE_OPTIONS}
          selected={filters.roles}
          onChange={(roles) => set('roles', roles)}
        />
      </FilterSection>

      <FilterSection title="연차">
        <ChipGroup
          aria-label="연차"
          options={LEVEL_OPTIONS}
          selected={filters.levels}
          onChange={(levels) => set('levels', levels)}
        />
      </FilterSection>

      <FilterSection title="고객사">
        <ClientChips
          selected={filters.clients}
          options={clientOptions}
          onChange={(clients) => set('clients', clients)}
        />
      </FilterSection>

      <FilterSection title="기간">
        <PeriodRange value={filters.period} onChange={(period) => set('period', period)} />
      </FilterSection>
    </div>
  )
}
