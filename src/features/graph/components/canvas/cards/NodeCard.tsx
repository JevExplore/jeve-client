import { memo } from 'react'

import { cn } from '@/common/utils/cn'

import { cardSizeOf, type CardKind } from '../../../constants'
import type { CanvasNode, NodeLook } from '../../../utils/looks'
import { CARD_ID_ATTR } from '../graph-controller'
import CardBody from './CardBody'
import SkillCard from './SkillCard'

const LOOK: Record<NodeLook, string> = {
  normal: '',
  // 고름 — 두꺼운 선택 테두리 + 그림자
  sel: 'border-graph-selected ring-2 ring-graph-selected shadow-popover',
  // 질의에 맞음 — 결과와 같은 빨강 (graph-lab 'hit')
  hit: 'border-graph-person ring-2 ring-graph-person',
  // 올리거나 고른 노드와 이어진 인물 — 새 색 없이 제 테두리를 진하게 (NEAR)
  near: '',
  dim: 'opacity-20',
}

/** 이어진 인물 — 결과 인물은 빨강을 꽉 채워, 다른 참여자는 회색을 한 단계 진하게 */
const NEAR: Partial<Record<CardKind, string>> = {
  result: 'border-graph-person shadow-card',
  person: 'border-strong shadow-card',
}

const SHELL: Record<Exclude<CardKind, 'skill'>, string> = {
  result: 'rounded-full border-graph-person/60 bg-graph-person-subtle px-4.5',
  person: 'rounded-full border-strong bg-surface px-4.5',
  project: 'rounded-xs border-graph-project bg-graph-project-subtle px-3.5',
  program: 'rounded-md border-graph-business bg-graph-business-subtle px-3.5',
  client: 'rounded-lg border-graph-client bg-graph-client-subtle px-3.5',
  domain: 'rounded-md border-strong bg-surface px-3.5',
}

/**
 * 그래프 노드 자리에 겹쳐 그리는 카드 (graph-lab "Cytoscape + 카드")
 * 사람은 알약, 프로젝트는 각진 카드, 사업은 둥근 카드, 고객사는 둥근 상자, 기술은 육각형
 * 누르기 · 끌기는 아래 Cytoscape 노드가 받음 (카드는 보이기만 함)
 * 자리는 GraphController가 잡음 — 잡기 전에는 숨겨 둠
 */
function NodeCard({ node, hovered = false }: { node: CanvasNode; hovered?: boolean }) {
  const [width, height] = cardSizeOf(node.kind, node.name)
  const frame = {
    [CARD_ID_ATTR]: node.id,
    style: { width, height, visibility: 'hidden' as const },
  }

  if (node.card === 'skill') {
    return <SkillCard node={node} frame={frame} width={width} height={height} hovered={hovered} />
  }

  return (
    <div
      {...frame}
      className={cn(
        'group/card absolute top-0 left-0 flex items-center justify-center [contain:layout_style]',
        // 많이 축소되면 크게 보이는 강조 카드 (GraphController가 data-enlarged를 주고 키움)
        hovered ? 'z-50' : 'data-enlarged:z-40',
      )}
    >
      <div
        style={{
          width: hovered ? 'auto' : width,
          minWidth: width,
          height,
          maxWidth: 'calc(440px * var(--name-scale, 1))',
        }}
        className={cn(
          'flex shrink-0 items-center gap-2.5 overflow-hidden border-thick transition-transform duration-150 ease-out',
          SHELL[node.card],
          // 일반 카드는 이름 한 줄을 가운데에, 묶음 카드는 이름 · '+N'을 양끝에
          node.cluster
            ? 'justify-between border-brand bg-surface px-3.5 shadow-selected'
            : 'justify-center',
          LOOK[node.look],
          node.look === 'near' && !node.cluster && NEAR[node.card],
          // 강조로 이미 커진 카드는 호버 배율을 더하지 않음 (보이는 카드가 누르는 자리 · 옆 카드 자리를 넘지 않게)
          hovered && 'scale-[1.06] shadow-popover group-data-enlarged/card:scale-100',
        )}
      >
        <CardBody node={node} />
      </div>
    </div>
  )
}

function areNodeCardPropsEqual(
  prev: { node: CanvasNode; hovered?: boolean },
  next: { node: CanvasNode; hovered?: boolean },
) {
  return (
    prev.hovered === next.hovered &&
    prev.node.id === next.node.id &&
    prev.node.name === next.node.name &&
    prev.node.kind === next.node.kind &&
    prev.node.card === next.node.card &&
    prev.node.look === next.node.look &&
    prev.node.cluster?.hubName === next.node.cluster?.hubName &&
    prev.node.cluster?.count === next.node.cluster?.count &&
    prev.node.cluster?.sampleNames[0] === next.node.cluster?.sampleNames[0] &&
    prev.node.cluster?.sampleNames[1] === next.node.cluster?.sampleNames[1]
  )
}

/** 노드의 시각 속성이 그대로면 (호버로 새 객체가 만들어져도) 다시 그리지 않음 */
export default memo(NodeCard, areNodeCardPropsEqual)
