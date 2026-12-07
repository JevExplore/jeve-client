import { memo } from 'react'

import { cn } from '@/common/utils/cn'

import { CARD_SIZE, type CardKind } from '../../../constants'
import type { CanvasNode, NodeLook } from '../../../utils/looks'
import { CARD_ID_ATTR } from '../graph-controller'
import CardBody from './CardBody'
import SkillCard from './SkillCard'

const LOOK: Record<NodeLook, string> = {
  normal: '',
  // 고름 — 범례에 없는 색 (남색이면 프로젝트 테두리와 구별이 안 됨)
  sel: 'border-graph-selected ring-2 ring-graph-selected',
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
  person: 'rounded-full border-graph-participant bg-graph-participant-subtle px-4.5',
  project: 'rounded-xs border-graph-project bg-graph-project-subtle px-3.5',
  program: 'rounded-md border-graph-business bg-graph-business-subtle px-3.5',
  client: 'rounded-lg border-graph-client bg-graph-client-subtle px-3.5',
  domain: 'rounded-md border-border-strong bg-surface px-3.5',
}

/**
 * 그래프 노드 자리에 겹쳐 그리는 카드 (graph-lab "Cytoscape + 카드")
 * 사람은 알약, 프로젝트는 각진 카드, 사업은 둥근 카드, 고객사는 둥근 상자, 기술은 육각형
 * 누르기 · 끌기는 아래 Cytoscape 노드가 받음 (카드는 보이기만 함)
 * 자리는 GraphController가 잡음 — 잡기 전에는 숨겨 둠
 */
function NodeCard({ node }: { node: CanvasNode }) {
  const [width, height] = CARD_SIZE[node.kind]
  const frame = {
    [CARD_ID_ATTR]: node.id,
    style: { width, height, visibility: 'hidden' as const },
  }

  if (node.card === 'skill') return <SkillCard node={node} frame={frame} />

  return (
    <div
      {...frame}
      className={cn(
        'absolute top-0 left-0 flex items-center gap-2.5 border-thick transition-[opacity,box-shadow,border-color]',
        SHELL[node.card],
        // 사람은 이름 한 줄을 가운데에
        (node.card === 'person' || node.card === 'result') && 'justify-center',
        node.cluster && 'justify-between border-brand bg-surface px-3.5 shadow-selected',
        LOOK[node.look],
        node.look === 'near' && !node.cluster && NEAR[node.card],
      )}
    >
      <CardBody node={node} />
    </div>
  )
}

/** 노드가 그대로면 (말풍선 · 마우스만 바뀔 때) 다시 그리지 않음 */
export default memo(NodeCard)
