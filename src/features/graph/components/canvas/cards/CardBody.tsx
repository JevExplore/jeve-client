import { cn } from '@/common/utils/cn'

import type { CanvasNode } from '../../../utils/looks'
import { CardLines } from './CardText'

/**
 * 사람 카드는 이름 한 줄만, 가운데에 크게 (경력은 올렸을 때 말풍선에서 봄)
 * 멀리서 볼수록 이름을 키움 — --name-scale은 GraphController가 확대에 맞춰 넣음
 */
function PersonName({ name, participant }: { name: string; participant: boolean }) {
  return (
    <span
      style={{ transform: 'scale(var(--name-scale, 1))' }}
      className={cn(
        'inline-block origin-center truncate text-title-panel',
        // 다른 참여자는 진한 회색 — 결과 인물(남색)보다 한 단계 약하게
        participant ? 'text-secondary' : 'text-primary',
      )}
    >
      {name}
    </span>
  )
}

/** 카드 안쪽 — 종류마다 글자 순서가 다름 (기술은 SkillCard가 따로 그림). 코드는 노드 id */
export default function CardBody({ node }: { node: CanvasNode }) {
  if (node.cluster) {
    const { hubName, sampleNames, count } = node.cluster
    const samples =
      sampleNames.length > 0
        ? `${sampleNames.slice(0, 2).join(', ')}${count > 2 ? ' 외' : ''}`
        : '눌러서 펼치기'
    return (
      <>
        <CardLines title={hubName} sub={samples} />
        <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-caption-strong text-on-brand tabular-nums">
          +{count}
        </span>
      </>
    )
  }

  switch (node.kind) {
    case 'person':
      return <PersonName name={node.name} participant={node.card === 'person'} />
    case 'project':
      return <CardLines title={node.name} sub={`${node.id} · 프로젝트`} subFirst />
    case 'program':
      return <CardLines title={node.name} sub={`${node.id} · 사업`} subFirst />
    case 'client':
      return <CardLines title={node.name} sub={`고객사 · ${node.id}`} />
    case 'domain':
      return <CardLines title={node.name} sub={`${node.id} · 도메인`} subFirst />
    case 'skill':
      return null
  }
}
