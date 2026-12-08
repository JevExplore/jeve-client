import type { ReactNode } from 'react'

import { Icon, Segmented } from '@/common/components'
import { cn } from '@/common/utils/cn'

export type SideTab = 'filter' | 'people'

/** 패널과 접었을 때 버튼이 같이 가리키는 id */
export const RESULT_SIDE_PANEL_ID = 'result-side-panel'

interface ResultSidePanelProps {
  tab: SideTab
  onTabChange: (tab: SideTab) => void
  onCollapse: () => void
  /** 걸린 조건 수 */
  filterCount: number
  /** 결과 인물 수 (머리 배지 · 접힌 결과 인물 버튼과 같은 값) */
  peopleCount: number
  /** 접힌 버튼으로 열었으면 접기 버튼에 포커스 (키보드로 연 사람이 바로 이어서 쓰게) */
  focusOnOpen?: boolean
  filter: ReactNode
  people: ReactNode
  className?: string
}

/**
 * Figma 오른쪽 패널 토글 · 필터 (480:6732) · 결과 인물 (480:6915)
 * 위에 필터 | 결과 인물 토글과 접기 버튼, 아래는 고른 탭 내용 (탭마다 따로 스크롤)
 */
export default function ResultSidePanel({
  tab,
  onTabChange,
  onCollapse,
  filterCount,
  peopleCount,
  focusOnOpen = false,
  filter,
  people,
  className,
}: ResultSidePanelProps) {
  return (
    <aside
      id={RESULT_SIDE_PANEL_ID}
      aria-label={tab === 'filter' ? '필터' : '결과 인물'}
      className={cn(
        'flex min-h-0 flex-col gap-3.5 rounded-lg border border-subtle bg-surface p-5',
        className,
      )}
    >
      <div className="flex shrink-0 items-center gap-3">
        <Segmented
          stretch
          aria-label="오른쪽 패널"
          options={[
            { value: 'filter', label: '필터', count: filterCount },
            { value: 'people', label: '결과 인물', count: peopleCount },
          ]}
          value={tab}
          onChange={onTabChange}
          className="min-w-0 flex-1"
        />
        <button
          type="button"
          onClick={onCollapse}
          autoFocus={focusOnOpen}
          aria-label="패널 접기"
          aria-expanded
          aria-controls={RESULT_SIDE_PANEL_ID}
          className="flex size-8 shrink-0 items-center justify-center rounded-md text-icon-default transition-colors hover:bg-subtle hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus"
        >
          <Icon name="panel-right" />
        </button>
      </div>
      {/* 필터는 내용이 길면 이 칸이 스크롤, 결과 인물은 목록이 스크롤 (고른 사람이 보이게 목록만 옮김).
          필터는 스크롤바를 패널 안쪽 여백으로 밀어 냄 (초기화 · 칩이 스크롤바에 붙지 않게). 스크롤바는 마우스를 올렸을 때만 보임 */}
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-y-auto',
          tab === 'filter' && '-mr-3.5 scrollbar-on-hover pr-3.5',
        )}
      >
        {tab === 'filter' ? filter : people}
      </div>
    </aside>
  )
}
