import type { ReactNode } from 'react'

import { Icon } from '@/common/components'

import type { PeriodStatus } from '../SearchResultView'
import type { FilterFacet, GraphFilter } from '../../types'
import type { FacetOptions } from '../../utils/graph-filter'
import KindMark from '../shared/KindMark'
import FacetSection from './FacetSection'
import PeriodSection from './PeriodSection'

interface FilterContentProps {
  filter: GraphFilter
  /** 최신 값을 받아 바꾸는 함수로 넘김 (연달아 눌러도 앞의 변경을 덮어쓰지 않게) */
  onChange: (update: (prev: GraphFilter) => GraphFilter) => void
  /** 다 켬 */
  onReset: () => void
  /** 적용된 필터 수 (꺼 둔 칩 + 기간 필터) */
  offCount: number
  /** 지금 그래프에서 만든 칩 항목 */
  facets: FacetOptions
  /** 기간 필터에 표시할 연도 목록 (최신 순) */
  periodYears: number[]
  /** 서버 기간 결과 상태 (#268). 없으면 예전처럼 */
  periodStatus?: PeriodStatus
}

const SECTIONS: { facet: FilterFacet; title: string; mark: ReactNode; emptyHint: string }[] = [
  {
    facet: 'role',
    title: '역할',
    // 역할은 그래프 카드 종류가 아니라서 기간(달력)처럼 아이콘으로
    mark: <Icon name="user" size={14} className="shrink-0 text-secondary" />,
    emptyHint: '프로젝트 참여가 보이면 생겨요',
  },
  {
    facet: 'skill',
    title: '기술',
    mark: <KindMark kind="skill" />,
    emptyHint: '사람을 누르면 보유 기술이 생겨요',
  },
  {
    facet: 'project',
    title: '프로젝트',
    mark: <KindMark kind="project" />,
    emptyHint: '사람을 누르면 참여한 프로젝트가 생겨요',
  },
  {
    facet: 'business',
    title: '사업',
    mark: <KindMark kind="program" />,
    emptyHint: '프로젝트를 누르면 사업이 생겨요',
  },
  {
    facet: 'client',
    title: '고객사',
    mark: <KindMark kind="client" />,
    emptyHint: '프로젝트를 누르면 고객사가 생겨요',
  },
]

/** Figma Filter Panel (82:375) 내용 — 기간 + 그래프에서 만든 역할 · 기술 · 프로젝트 · 사업 · 고객사 칩 (머리는 ResultSidePanel) */
export default function FilterContent({
  filter,
  onChange,
  onReset,
  offCount,
  facets,
  periodYears,
  periodStatus,
}: FilterContentProps) {
  return (
    <div className="flex flex-col gap-5.5">
      <div className="flex items-center justify-between">
        <p className="text-small text-placeholder">
          {offCount > 0 ? `필터 ${offCount}개 적용 중` : '모두 보는 중'}
        </p>
        <button
          type="button"
          onClick={onReset}
          className="rounded-xs text-small-medium text-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-focus"
        >
          초기화
        </button>
      </div>

      <PeriodSection
        period={filter.period}
        years={periodYears}
        status={periodStatus}
        onChange={(period) => onChange((prev) => ({ ...prev, period }))}
      />

      {SECTIONS.map(({ facet, ...section }) => (
        <FacetSection
          key={facet}
          {...section}
          options={facets[facet]}
          off={filter.off[facet]}
          onChange={(off) => onChange((prev) => ({ ...prev, off: { ...prev.off, [facet]: off } }))}
        />
      ))}
    </div>
  )
}
