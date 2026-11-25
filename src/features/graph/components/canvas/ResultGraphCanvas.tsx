import type { GraphLayout } from '@/common/stores/layout-store'

import type { Person } from '../../types'
import type { CanvasEdge, CanvasNode } from '../../utils/looks'
import GraphCanvas from './GraphCanvas'
import PersonTooltip from './PersonTooltip'
import type { Insets } from './viewport'

/** 탐색 상태에서 그래프에 필요한 것만 (useGraphExplorer 반환값 전체에 묶이지 않게) */
interface ExplorerView {
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  focusIds: string[]
  fitKey: number
  /** 질의 결과 칸이 떠 있는지 (왼쪽을 더 비움) */
  query: object | null
  pick: (id: string) => void
  select: (id: string | null) => void
}

interface HoverView {
  hoveredId: string | null
  hover: (id: string) => void
  unhover: (id: string) => void
}

interface ResultGraphCanvasProps {
  explorer: ExplorerView
  hover: HoverView
  mode: GraphLayout
  /** 필터에 맞는 결과 인물 (말풍선 내용) */
  people: Person[]
  businessName: string
}

/** 그래프를 맞출 때 비울 자리 — 위 머리, 아래 질문 칩 · 입력창 · 버튼, 오른쪽 확대 버튼 */
const INSETS: Insets = { top: 96, right: 76, bottom: 124, left: 40 }
/** 질의 결과 칸(왼쪽 위 288px)이 떠 있을 때는 그만큼 왼쪽을 더 비움 */
const INSETS_WITH_QUERY: Insets = { ...INSETS, left: 328 }

/** 검색 결과 화면의 관계 그래프 — 탐색 상태 · 말풍선을 GraphCanvas에 이어 줌 */
export default function ResultGraphCanvas({
  explorer,
  hover,
  mode,
  people,
  businessName,
}: ResultGraphCanvasProps) {
  return (
    <GraphCanvas
      nodes={explorer.nodes}
      edges={explorer.edges}
      mode={mode}
      focusIds={explorer.focusIds}
      hoveredId={hover.hoveredId}
      onHover={hover.hover}
      onUnhover={hover.unhover}
      onNodeTap={explorer.pick}
      onBackgroundTap={() => explorer.select(null)}
      insets={explorer.query ? INSETS_WITH_QUERY : INSETS}
      fitKey={explorer.fitKey}
      aria-label={`결과 인물 ${people.length}명과 관련 프로젝트 · 사업 · 기술의 관계 그래프. 노드를 누르면 연결된 대상이 펼쳐져요.`}
      renderTooltip={(id) => {
        const person = people.find((p) => p.id === id)
        return person && <PersonTooltip person={person} businessName={businessName} />
      }}
    />
  )
}
