import { lazy, Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'

import type { GraphLayout } from '@/common/stores/layout-store'

import type { CompareSelection } from '../../hooks/useCompareSelection'
import type { Person } from '../../types'
import type { CanvasEdge, CanvasNode } from '../../utils/looks'
import { personFromNode } from '../../utils/person'
import GraphCanvas from './GraphCanvas'
import PersonTooltip from './PersonTooltip'
import type { GraphChrome } from '../panel/GraphPanel'
import type { Insets } from './viewport'

/** 2.5D는 three.js가 커서 고를 때만 불러옴 (배포 직후 청크 404 등 실패 시 전체 화면 대신 안내만 표시) */
const LayeredGraphCanvas = lazy(() =>
  import('./layered/LayeredGraphCanvas').catch(() => ({
    default: () => (
      <p className="absolute inset-x-0 top-1/2 text-center text-body text-secondary">
        2.5D 보기를 불러오지 못했어요. 자유나 줄 배치로 봐 주세요.
      </p>
    ),
  })),
)

/** 탐색 상태에서 그래프에 필요한 것만 (useGraphExplorer 반환값 전체에 묶이지 않게) */
interface ExplorerView {
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  selectedId: string | null
  hoveredNodeId: string | null
  focusIds: string[]
  fitKey: number
  resetKey: number
  tap: (id: string, options?: { expand?: boolean }) => void
  select: (id: string | null) => void
  canCollapse: boolean
  collapse: () => void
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
  /** 켜져 있으면 노드를 누를 때 연결을 펼침 (꺼져 있으면 선택 · 강조만) */
  expandMode?: boolean
  /** 바뀌면 (정렬 버튼) 처음부터 다시 배치 */
  tidyKey: number
  /** 2.5D 층 집중 보기 켜짐 · 꺼짐 알림 ('처음으로' 버튼 활성 기준용) */
  onLayerFocusChange?: (focused: boolean) => void
  /** 카드를 끌어 옮겼는지 바뀜 ('처음으로' 버튼을 켜는 조건) */
  onNodesMovedChange?: (moved: boolean) => void
  /** 결과 인물 (말풍선 내용). 목록에 없는 사람은 그래프 노드 정보로 보임 */
  people: Person[]
  /** 필터로 숨긴 사람을 뺀 결과 인물 수 (머리 배지와 같은 값, 그래프 설명 문구에 씀) */
  shownCount: number
  businessName: string
  /** 고른 사람의 상세보기 버튼, 또는 한 번 더 누름 — 상세 모달 */
  onOpenDetail: (id: string) => void
  /** 비교에 담은 사람 */
  compared: CompareSelection
  /** 그래프에서 사람을 비교에 담거나 뺌 */
  onCompare: (person: { id: string; name: string }) => void
  /** GraphPanel이 잰 위아래 가리는 자리 px. 있으면 그 사이에서 같은 틈을 두고 맞춤 */
  chrome?: GraphChrome | null
}

/** 그래프를 맞출 때 비울 자리 — 위 머리, 아래 입력창 · 버튼, 오른쪽 확대 버튼 (위아래는 GraphPanel이 재기 전 기본값) */
const INSETS: Insets = { top: 116, right: 76, bottom: 84, left: 40 }
/** 잰 머리 줄 아래로 비우는 틈 px */
const CHROME_GAP_TOP = 24
/** 잰 도구 모음 · 질문 입력 위로 비우는 틈 px (입력창이 그래프에 붙어 보이지 않게 위보다 넉넉히) */
const CHROME_GAP_BOTTOM = 40
/** 위 틈 중 열 이름 작은 글자가 들어가도 되는 자리 px (머리와는 8px 이상 떨어지게) */
const LABEL_ROOM = 16
/**
 * 그래프 폭이 이보다(rem) 좁으면 GraphPanel이 도구 모음을 질문 입력 위로 쌓음 (GraphPanel의 @4xl = 56rem)
 * 그만큼 아래를 더 비워서 맞춘 직후 노드가 도구 모음에 가리지 않게
 */
const NARROW_WIDTH_REM = 64
const NARROW_BOTTOM = 140

/** 검색 결과 화면의 관계 그래프 — 탐색 상태 · 말풍선을 GraphCanvas에 이어 줌 */
export default function ResultGraphCanvas({
  explorer,
  hover,
  mode,
  expandMode = false,
  tidyKey,
  onLayerFocusChange,
  onNodesMovedChange,
  people,
  shownCount,
  businessName,
  onOpenDetail,
  compared,
  onCompare,
  chrome = null,
}: ResultGraphCanvasProps) {
  // 그래프에서 눌러 고른 노드 — 카드 · 질의 목록으로 고른 사람은 그래프에서 누르면 먼저 펼침
  // 누를 때의 펼치기 모드도 기억 — 끈 채로 고른 사람을 펼치기를 켜고 다시 누르면 상세 대신 펼침
  const [tapped, setTapped] = useState<{ id: string; expandMode: boolean } | null>(null)
  // 다른 곳(카드 · 질의 목록 · 빈 곳 · 처음으로)에서 고른 것이 바뀌면 잊음 — 그리는 중에 맞춤 (effect 없이)
  if (tapped !== null && tapped.id !== explorer.selectedId) setTapped(null)
  /** 그려진 사람 카드 (펼쳐서 찾은 사람 포함). '+N' 묶음 카드는 한 사람이 아니라 뺌 */
  const personNode = (id: string | null) => {
    const node = explorer.nodes.find((n) => n.id === id)
    return node?.kind === 'person' && !node.cluster ? node : undefined
  }
  const selectedPerson = personNode(explorer.selectedId)
  /** 같은 펼치기 모드로 그래프에서 눌러 고른 사람이면 다음 누르기는 상세 */
  const opensDetail = (id: string) =>
    tapped?.id === id &&
    tapped.expandMode === expandMode &&
    id === explorer.selectedId &&
    selectedPerson !== undefined

  const wrapperRef = useRef<HTMLDivElement>(null)
  // 2.5D 입장은 이 검색 결과에서 한 번만 — 2.5D ↔ 자유 · 줄 배치를 오가며 장면이 새로 생겨도 다시 기다리지 않게
  const layerIntroPlayedRef = useRef(false)
  const claimLayerIntro = useCallback(() => {
    if (layerIntroPlayedRef.current) return false
    layerIntroPlayedRef.current = true
    return true
  }, [])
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
  const insets = useMemo(
    () => ({
      ...INSETS,
      // 쟀으면 머리 아래 · 도구 모음 위로 같은 틈만 비움 (패널을 접어 버튼이 내려가거나 좁아서 도구 모음이 쌓여도 따라감)
      top: chrome ? chrome.top + CHROME_GAP_TOP : INSETS.top,
      bottom: chrome ? chrome.bottom + CHROME_GAP_BOTTOM : narrow ? NARROW_BOTTOM : INSETS.bottom,
      topRoom: chrome ? LABEL_ROOM : 0,
    }),
    [narrow, chrome],
  )

  const canvasProps = {
    nodes: explorer.nodes,
    edges: explorer.edges,
    focusIds: explorer.focusIds,
    anchorId: explorer.selectedId,
    hoveredId: hover.hoveredId,
    tooltipAnchorId: explorer.hoveredNodeId,
    onHover: hover.hover,
    onUnhover: hover.unhover,
    // 펼치기 모드가 꺼져 있으면 선택만, 켜져 있으면 연결 펼침 (고른 사람을 다시 누르면 상세 모달)
    // Shift를 누르고 사람을 누르면 고르지 않고 비교에만 담음
    onNodeTap: (id: string, shift: boolean) => {
      const person = shift ? personNode(id) : undefined
      if (person) {
        onCompare({ id, name: person.name })
      } else if (opensDetail(id)) {
        onOpenDetail(id)
      } else {
        setTapped({ id, expandMode })
        explorer.tap(id, { expand: expandMode })
      }
    },
    onBackgroundTap: () => explorer.select(null),
    // 고른 노드 아래 중앙 버튼 — 사람이면 '상세보기', 그 노드에서 펼친 것이 화면에 있으면 '접기'
    nodeActions:
      selectedPerson || explorer.canCollapse
        ? {
            onOpenDetail: selectedPerson && (() => onOpenDetail(selectedPerson.id)),
            compare:
              selectedPerson && (!compared.full || compared.ids.has(selectedPerson.id))
                ? {
                    added: compared.ids.has(selectedPerson.id),
                    onToggle: () => onCompare({ id: selectedPerson.id, name: selectedPerson.name }),
                  }
                : undefined,
            onCollapse: explorer.canCollapse
              ? () => {
                  setTapped(null)
                  explorer.collapse()
                }
              : undefined,
          }
        : null,
    insets,
    fitKey: explorer.fitKey,
    tidyKey,
    resetKey: explorer.resetKey,
    onNodesMovedChange,
    'aria-label': `결과 인물 ${shownCount}명과 관련 프로젝트 · 사업 · 기술의 관계 그래프. 노드를 누르면 연결이 강조되고, 펼치기 버튼을 켜고 누르면 연결된 대상을 더 펼칠 수 있어요. 사람을 고르면 상세보기와 비교에 담기 버튼이 나와요.`,
    renderTooltip: (id: string) => {
      const node = personNode(id)
      const person = people.find((p) => p.id === id) ?? (node && personFromNode(node))
      return (
        person && (
          <PersonTooltip
            person={person}
            businessName={businessName}
            hint={opensDetail(id) ? '다시 누르면 상세를 볼 수 있어요' : undefined}
          />
        )
      )
    },
  }

  return (
    // isolate: Cytoscape 층(z-index 1~3)이 GraphPanel의 머리 · 입력창 위로 올라오지 않게 이 안에 가둠
    <div ref={wrapperRef} className="absolute inset-0 isolate">
      {mode === 'layers' ? (
        <Suspense fallback={null}>
          <LayeredGraphCanvas
            {...canvasProps}
            onLayerFocusChange={onLayerFocusChange}
            claimIntro={claimLayerIntro}
          />
        </Suspense>
      ) : (
        <GraphCanvas {...canvasProps} mode={mode} />
      )}
    </div>
  )
}
