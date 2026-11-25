import { Icon, Segmented } from '@/common/components'
import { cn } from '@/common/utils/cn'

import { CRITERIA_HINT, CRITERIA_OPTIONS, LEVEL_OPTIONS, ROLE_OPTIONS } from '../../constants'
import type { Filters } from '../../types'
import ChipGroup from './ChipGroup'
import ClientChips from './ClientChips'
import FilterSection from './FilterSection'
import PeriodRange from './PeriodRange'

const FILTER_PANEL_ID = 'graph-filter-panel'

interface FilterPanelProps {
  filters: Filters
  /** 최신 값을 받아 바꾸는 함수로 넘김 (연달아 눌러도 앞의 변경을 덮어쓰지 않게) */
  onChange: (update: (prev: Filters) => Filters) => void
  /** 처음 검색한 조건으로 되돌림 */
  onReset: () => void
  onClose: () => void
  clientOptions: string[]
  /** 필터 버튼으로 열었으면 닫기 버튼에 포커스 (키보드로 연 사람이 바로 이어서 쓰게) */
  focusOnOpen?: boolean
  className?: string
}

/** Figma Filter Panel (82:375) — 검색 기준 · 역할 · 연차 · 고객사 · 기간 */
export default function FilterPanel({
  filters,
  onChange,
  onReset,
  onClose,
  clientOptions,
  focusOnOpen = false,
  className,
}: FilterPanelProps) {
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    onChange((prev) => ({ ...prev, [key]: value }))

  return (
    <aside
      id={FILTER_PANEL_ID}
      aria-labelledby={`${FILTER_PANEL_ID}-title`}
      className={cn(
        'flex flex-col gap-5.5 overflow-y-auto rounded-lg border border-subtle bg-surface p-5',
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            autoFocus={focusOnOpen}
            aria-label="필터 닫기"
            aria-expanded
            aria-controls={FILTER_PANEL_ID}
            className="flex size-6 items-center justify-center rounded-md text-icon-primary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-focus"
          >
            <Icon name="panel-right" />
          </button>
          <h2 id={`${FILTER_PANEL_ID}-title`} className="text-title-card text-primary">
            필터
          </h2>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="rounded-xs text-body-medium text-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-focus"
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
    </aside>
  )
}
