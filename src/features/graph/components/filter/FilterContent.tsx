import type { CardKind } from '../../constants'
import type { FilterFacet, GraphFilter } from '../../types'
import type { FacetOptions } from '../../utils/graph-filter'
import FacetSection from './FacetSection'
import FilterSection from './FilterSection'
import PeriodRange from './PeriodRange'

interface FilterContentProps {
  filter: GraphFilter
  /** 최신 값을 받아 바꾸는 함수로 넘김 (연달아 눌러도 앞의 변경을 덮어쓰지 않게) */
  onChange: (update: (prev: GraphFilter) => GraphFilter) => void
  /** 다 켬 */
  onReset: () => void
  /** 꺼 둔 값 수 */
  offCount: number
  /** 지금 그래프에서 만든 칩 항목 */
  facets: FacetOptions
}

const SECTIONS: { facet: FilterFacet; title: string; kind: CardKind; emptyHint: string }[] = [
  { facet: 'role', title: '역할', kind: 'result', emptyHint: '프로젝트 참여가 보이면 생겨요' },
  { facet: 'skill', title: '기술', kind: 'skill', emptyHint: '사람을 누르면 보유 기술이 생겨요' },
  {
    facet: 'project',
    title: '프로젝트',
    kind: 'project',
    emptyHint: '사람을 누르면 참여한 프로젝트가 생겨요',
  },
  {
    facet: 'business',
    title: '사업',
    kind: 'program',
    emptyHint: '프로젝트를 누르면 사업이 생겨요',
  },
  {
    facet: 'client',
    title: '고객사',
    kind: 'client',
    emptyHint: '프로젝트를 누르면 고객사가 생겨요',
  },
]

/** Figma Filter Panel (82:375) 내용 — 그래프에서 만든 역할 · 기술 · 프로젝트 · 사업 · 고객사 칩과 기간 (머리는 ResultSidePanel) */
export default function FilterContent({
  filter,
  onChange,
  onReset,
  offCount,
  facets,
}: FilterContentProps) {
  return (
    <div className="flex flex-col gap-5.5">
      <div className="flex items-center justify-between">
        <p className="text-small text-placeholder">
          {offCount > 0 ? `꺼 둔 항목 ${offCount}개` : '모두 보는 중'}
        </p>
        <button
          type="button"
          onClick={onReset}
          className="rounded-xs text-small-medium text-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-focus"
        >
          초기화
        </button>
      </div>

      {SECTIONS.map(({ facet, ...section }) => (
        <FacetSection
          key={facet}
          {...section}
          options={facets[facet]}
          off={filter.off[facet]}
          onChange={(off) => onChange((prev) => ({ ...prev, off: { ...prev.off, [facet]: off } }))}
        />
      ))}

      {/* TODO: 그래프 데이터에 프로젝트 · 참여 기간이 오면 (#91) 그 기간으로 거름 */}
      <FilterSection title="기간">
        <PeriodRange
          value={filter.period}
          onChange={(period) => onChange((prev) => ({ ...prev, period }))}
        />
      </FilterSection>
    </div>
  )
}
