import { cn } from '@/common/utils/cn'

import type { CanvasNode } from '../../../utils/looks'

/**
 * 사람 카드는 이름 한 줄만, 가운데에 크게 (경력은 올렸을 때 말풍선에서 봄)
 * 멀리서 볼수록 이름을 키움 — --name-scale은 GraphController가 확대에 맞춰 넣음
 */
function PersonName({ name, participant }: { name: string; participant: boolean }) {
  return (
    <span
      style={{ fontSize: 'calc(var(--text-title-panel) * var(--name-scale, 1))' }}
      className={cn(
        'min-w-0 truncate text-title-panel leading-tight',
        // 다른 참여자는 진한 회색 — 결과 인물(남색)보다 한 단계 약하게
        participant ? 'text-secondary' : 'text-primary',
      )}
    >
      {name}
    </span>
  )
}

/** 카드 안쪽 — 일반 카드는 이름 한 줄을 가운데에, 묶음 카드는 허브 이름 · 대표 인물 · +N (기술은 SkillCard가 따로 그림) */
export default function CardBody({ node }: { node: CanvasNode }) {
  if (node.cluster) {
    const { hubName, sampleNames, count } = node.cluster
    const samples =
      sampleNames.length > 0
        ? `${sampleNames.slice(0, 2).join(', ')}${count > 2 ? ' 외' : ''}`
        : '눌러서 펼치기'
    return (
      <>
        <span className="flex min-w-0 flex-col">
          <span
            style={{ fontSize: 'calc(var(--text-title-card) * min(var(--name-scale, 1), 1.7))' }}
            className="truncate text-title-card leading-tight text-primary"
          >
            {hubName}
          </span>
          <span className="truncate text-caption text-placeholder [[data-zoomed-out]_&]:hidden">
            {samples}
          </span>
        </span>
        <span
          style={{ fontSize: 'calc(var(--text-small-strong) * min(var(--name-scale, 1), 1.5))' }}
          className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-small-strong leading-tight text-on-brand tabular-nums"
        >
          +{count}
        </span>
      </>
    )
  }

  if (node.kind === 'person') {
    return <PersonName name={node.name} participant={node.card === 'person'} />
  }
  if (node.kind === 'skill') return null

  return (
    <span
      style={{ fontSize: 'calc(var(--text-title-card) * min(var(--name-scale, 1), 1.8))' }}
      className="truncate text-center text-title-card leading-tight text-primary"
    >
      {node.name}
    </span>
  )
}
