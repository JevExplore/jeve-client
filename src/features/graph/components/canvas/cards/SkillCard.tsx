import type { CSSProperties } from 'react'

import { cn } from '@/common/utils/cn'

import type { CanvasNode } from '../../../utils/looks'

/** 육각형 — 바깥은 테두리 색, 안쪽을 조금 줄여 바탕색을 깔아 테두리처럼 보이게 */
const HEXAGON =
  '[clip-path:polygon(16px_0,calc(100%-16px)_0,100%_50%,calc(100%-16px)_100%,16px_100%,0_50%)]'

interface SkillCardProps {
  node: CanvasNode
  /** NodeCard가 넘기는 자리 · 크기 (data-node-id 포함) */
  frame: Record<string, unknown> & { style: CSSProperties }
}

/** 기술 카드 — 육각형이라 테두리 · 링 대신 바깥 색을 바꾸고 안쪽을 더 줄여 굵게 보임 */
export default function SkillCard({ node, frame }: SkillCardProps) {
  const ring =
    node.look === 'sel' ? 'bg-graph-selected' : node.look === 'hit' ? 'bg-graph-person' : null

  return (
    <div
      {...frame}
      className={cn(
        'absolute top-0 left-0 transition-opacity',
        HEXAGON,
        ring ?? 'bg-graph-skill',
        node.look === 'dim' && 'opacity-20',
      )}
    >
      <span
        className={cn(
          'absolute flex items-center justify-center bg-graph-skill-subtle px-4',
          HEXAGON,
          ring ? 'inset-0.75' : 'inset-[1.5px]',
        )}
      >
        <span
          style={{ fontSize: 'calc(var(--text-title-card) * min(var(--name-scale, 1), 1.5))' }}
          className="truncate text-title-card leading-none text-primary"
        >
          {node.name}
        </span>
      </span>
    </div>
  )
}
