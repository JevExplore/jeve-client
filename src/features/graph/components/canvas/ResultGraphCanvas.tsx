import { useLayoutEffect, useMemo, useRef, useState } from 'react'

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
  selectedId: string | null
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
  /** 고른 결과 인물을 한 번 더 누름 — 상세 모달 */
  onOpenDetail: (id: string) => void
}

/** 그래프를 맞출 때 비울 자리 — 위 머리, 아래 질문 칩 · 입력창 · 버튼, 오른쪽 확대 버튼 */
const INSETS: Insets = { top: 96, right: 76, bottom: 124, left: 40 }
/** 질의 결과 칸(왼쪽 위 288px)이 떠 있을 때는 그만큼 왼쪽을 더 비움 */
const INSETS_WITH_QUERY: Insets = { ...INSETS, left: 328 }
/**
 * 그래프 폭이 이보다(rem) 좁으면 GraphPanel이 도구 모음을 질문 입력 위로 쌓음 (GraphPanel의 @4xl = 56rem).
 * 그만큼 아래를 더 비워서 맞춘 직후 아래쪽 노드가 도구 모음에 가리지 않게
 */
const NARROW_WIDTH_REM = 56
const NARROW_BOTTOM = 180

/** 검색 결과 화면의 관계 그래프 — 탐색 상태 · 말풍선을 GraphCanvas에 이어 줌 */
export default function ResultGraphCanvas({
  explorer,
  hover,
  mode,
  people,
  businessName,
  onOpenDetail,
}: ResultGraphCanvasProps) {
  // 그래프에서 눌러 고른 노드 — 카드 · 질의 목록으로 고른 사람은 그래프에서 누르면 먼저 펼침
  const [tappedId, setTappedId] = useState<string | null>(null)
  // 다른 곳(카드 · 질의 목록 · 빈 곳 · 처음으로)에서 고른 것이 바뀌면 잊음 — 그리는 중에 맞춤 (effect 없이)
  if (tappedId !== null && tappedId !== explorer.selectedId) setTappedId(null)
  /** 그래프에서 눌러 고른 결과 인물이면 다음 누르기는 상세 */
  const opensDetail = (id: string) =>
    id === tappedId && id === explorer.selectedId && people.some((p) => p.id === id)

  const wrapperRef = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  // ResizeObserver는 observe하자마자 한 번 부르므로 첫 크기도 여기서 잡힘
  useLayoutEffect(() => {
    const wrapper = wrapperRef.current
    if (!wrapper) return
    // @4xl은 rem 기준이라 브라우저 기본 글자 크기를 바꾸면 px 경계도 바뀜. 같은 기준으로 계산
    const observer = new ResizeObserver(() => {
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      setNarrow(wrapper.clientWidth < NARROW_WIDTH_REM * rem)
    })
    observer.observe(wrapper)
    return () => observer.disconnect()
  }, [])
  const insets = useMemo(() => {
    const base = explorer.query ? INSETS_WITH_QUERY : INSETS
    return narrow ? { ...base, bottom: NARROW_BOTTOM } : base
  }, [explorer.query, narrow])

  return (
    <div ref={wrapperRef} className="absolute inset-0">
      <GraphCanvas
        nodes={explorer.nodes}
        edges={explorer.edges}
        mode={mode}
        focusIds={explorer.focusIds}
        hoveredId={hover.hoveredId}
        onHover={hover.hover}
        onUnhover={hover.unhover}
        // 처음 누르면 고르고 펼침, 그렇게 고른 결과 인물을 다시 누르면 상세
        onNodeTap={(id) => {
          if (opensDetail(id)) {
            onOpenDetail(id)
          } else {
            setTappedId(id)
            explorer.pick(id)
          }
        }}
        onBackgroundTap={() => explorer.select(null)}
        insets={insets}
        fitKey={explorer.fitKey}
        aria-label={`결과 인물 ${people.length}명과 관련 프로젝트 · 사업 · 기술의 관계 그래프. 노드를 누르면 연결된 대상이 펼쳐지고, 고른 사람을 다시 누르면 상세를 볼 수 있어요.`}
        renderTooltip={(id) => {
          const person = people.find((p) => p.id === id)
          return (
            person && (
              <PersonTooltip
                person={person}
                businessName={businessName}
                hint={opensDetail(id) ? '다시 누르면 상세를 볼 수 있어요' : undefined}
              />
            )
          )
        }}
      />
    </div>
  )
}
