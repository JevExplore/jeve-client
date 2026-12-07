import type { CSSProperties } from 'react'
import { motion } from 'motion/react'

import { cn } from '@/common/utils/cn'

import type { CanvasNode } from '../../../utils/looks'

/** 육각형 — 바깥은 테두리 색, 안쪽 패딩만큼 줄여 바탕색을 깔아 테두리처럼 보이게 */
const HEXAGON =
  '[clip-path:polygon(16px_0,calc(100%-16px)_0,100%_50%,calc(100%-16px)_100%,16px_100%,0_50%)]'

const HOVER_TRANSITION = { duration: 0.22, ease: [0.23, 1, 0.32, 1] as const }

interface SkillCardProps {
  node: CanvasNode
  /** NodeCard가 넘기는 자리 · 크기 (data-node-id 포함) */
  frame: Record<string, unknown> & { style: CSSProperties }
  width: number
  height: number
  hovered: boolean
}

/** 기술 카드 — 육각형이라 테두리 · 링 대신 바깥 색을 바꾸고 패딩을 키워 굵게 보임 */
export default function SkillCard({ node, frame, width, height, hovered }: SkillCardProps) {
  const ring =
    node.look === 'sel' ? 'bg-graph-selected' : node.look === 'hit' ? 'bg-graph-person' : null

  return (
    <div
      {...frame}
      className={cn('absolute top-0 left-0 flex items-center justify-center', hovered && 'z-50')}
    >
      <motion.div
        initial={false}
        animate={{ width: hovered ? 'auto' : width, scale: hovered ? 1.08 : 1 }}
        transition={HOVER_TRANSITION}
        style={{ minWidth: width, height, maxWidth: 'calc(360px * var(--name-scale, 1))' }}
        className={cn(
          'flex shrink-0 items-center justify-center transition-opacity',
          HEXAGON,
          ring ?? 'bg-graph-skill',
          ring ? 'p-0.75' : 'p-[1.5px]',
          node.look === 'dim' && 'opacity-20',
        )}
      >
        <span
          className={cn(
            'flex size-full min-w-0 items-center justify-center bg-graph-skill-subtle px-5',
            HEXAGON,
          )}
        >
          <span
            style={{ fontSize: 'calc(var(--text-title-card) * min(var(--name-scale, 1), 1.5))' }}
            className="truncate text-title-card leading-none text-primary"
          >
            {node.name}
          </span>
        </span>
      </motion.div>
    </div>
  )
}
