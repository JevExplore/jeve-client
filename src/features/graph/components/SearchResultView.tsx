import { useState } from 'react'

import { useLayoutStore } from '@/common/stores/layout-store'

import { CRITERIA_SUMMARY } from '../constants'
import { useGraphExplorer } from '../hooks/useGraphExplorer'
import { useHoveredNode } from '../hooks/useHoveredNode'
import { useResultFilters } from '../hooks/useResultFilters'
import type { SearchResult } from '../types'
import ResultGraphCanvas from './canvas/ResultGraphCanvas'
import PersonDetailModal from './detail/PersonDetailModal'
import FilterPanel from './filter/FilterPanel'
import FilterButton from './filter/FilterButton'
import GraphPanel from './panel/GraphPanel'
import GraphResetButton from './panel/GraphResetButton'
import GraphToolbar from './panel/GraphToolbar'
import ResultHeader from './panel/ResultHeader'
import PersonCarousel from './people/PersonCarousel'
import QueryMatchPicker from './query/QueryMatchPicker'

interface SearchResultViewProps {
  /** 물어본 질문 (머리 제목) */
  question: string
  result: SearchResult
  clientOptions: string[]
}

/**
 * Figma User1 / Main – 필터 열림 (82:203) · 필터 닫힘 (88:432)
 * 위: 관계 그래프(Cytoscape + 카드 탐색) + 필터, 아래: 결과 인물 카드 줄
 * 그래프와 카드는 고른 사람을 함께 표시
 */
export default function SearchResultView({
  question,
  result,
  clientOptions,
}: SearchResultViewProps) {
  const mode = useLayoutStore((state) => state.graphLayout)
  const setMode = useLayoutStore((state) => state.setGraphLayout)
  const [filterOpen, setFilterOpen] = useState(true)
  // 처음 그릴 때는 포커스를 옮기지 않고, 사용자가 열고 닫은 뒤부터 옮김
  const [filterToggled, setFilterToggled] = useState(false)
  const hovered = useHoveredNode()
  // 상세 모달을 연 사람
  const [detailId, setDetailId] = useState<string | null>(null)

  const {
    filters,
    setFilters,
    reset: resetFilters,
    hidden,
    people,
    activeCount,
  } = useResultFilters(result)
  const explorer = useGraphExplorer(result, hidden)

  /** 그 사람을 고르고 (그래프 · 카드에 표시) 상세 모달을 엶 */
  const openDetail = (id: string) => {
    explorer.select(id)
    setDetailId(id)
  }

  const toggleFilter = (open: boolean) => {
    setFilterOpen(open)
    setFilterToggled(true)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 px-6 py-4">
      {/* 그래프 줄은 최소 400px. 창이 낮으면 그래프가 0으로 찌그러지는 대신 본문이 스크롤됨.
          창이 60rem보다 좁으면 필터를 그래프 아래로 내려서 그래프 가로 폭을 확보 (사이드바 레일 + 필터) */}
      <div className="flex min-h-100 flex-1 gap-4 max-[60rem]:flex-none max-[60rem]:flex-col">
        <GraphPanel
          className="flex-1 max-[60rem]:h-100 max-[60rem]:flex-none"
          header={
            <ResultHeader
              title={question}
              count={people.length}
              criteria={CRITERIA_SUMMARY[filters.criteria]}
              scope={`${result.client} · 사업 ${result.business.code}`}
            />
          }
          filterButton={
            !filterOpen && <FilterButton count={activeCount} onClick={() => toggleFilter(true)} />
          }
          canvas={
            <ResultGraphCanvas
              explorer={explorer}
              hover={hovered}
              mode={mode}
              people={people}
              businessName={result.business.name}
              onOpenDetail={openDetail}
            />
          }
          toolbar={
            <GraphToolbar
              mode={mode}
              onModeChange={setMode}
              status={explorer.status}
              showStatus={explorer.query?.items.length === 0}
            />
          }
          inputAction={<GraphResetButton canReset={explorer.canReset} onReset={explorer.reset} />}
          onAsk={explorer.runQuery}
        />
        {filterOpen && (
          <FilterPanel
            className="w-70 shrink-0 max-[60rem]:w-full"
            filters={filters}
            onChange={setFilters}
            onReset={resetFilters}
            onClose={() => toggleFilter(false)}
            clientOptions={clientOptions}
            focusOnOpen={filterToggled}
          />
        )}
      </div>
      {/* 질의 답에 든 사람을 키보드로 고르는 칸 (Tab으로 들어올 때만 보임). 그래프 → 인물 카드 순서 사이 */}
      {explorer.query && explorer.query.items.length > 0 && (
        <QueryMatchPicker
          matches={explorer.query.items}
          selectedId={explorer.selectedId}
          // 인물 카드에 없는 사람도 있어서 고르면 그래프를 그 사람 쪽으로 옮김.
          // 좁은 창에서 필터를 지나며 본문이 내려가 있으면 그래프 패널도 화면 안으로
          onSelect={(id) => {
            explorer.select(id, true)
            document
              .querySelector('section[aria-label="관계 그래프"]')
              ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
          }}
        />
      )}
      <PersonCarousel
        className="h-40 shrink-0"
        people={people}
        businessName={result.business.name}
        selectedId={explorer.selectedId}
        matchedIds={explorer.matchedIds}
        onOpen={openDetail}
        onHover={hovered.hover}
        onUnhover={hovered.unhover}
      />
      <PersonDetailModal
        personId={detailId}
        businessCode={result.business.code}
        onClose={() => setDetailId(null)}
      />
    </div>
  )
}
