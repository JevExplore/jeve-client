import type { CSSProperties } from 'react'

import { cn } from '@/common/utils/cn'

import { SKILL_CARD_PAD, SKILL_NAME_SCALE_MAX, skillTextWidth } from '../../../constants'
import type { CanvasNode } from '../../../utils/looks'

/** 육각형 — 바깥은 테두리 색, 안쪽 패딩만큼 줄여 바탕색을 깔아 테두리처럼 보이게 */
const HEXAGON =
  '[clip-path:polygon(16px_0,calc(100%-16px)_0,100%_50%,calc(100%-16px)_100%,16px_100%,0_50%)]'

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
  // 멀리서 볼 때 이름을 키우되 카드 폭(누르는 자리 · 옆 카드 틈)을 넘지 않을 만큼만
  const nameScaleMax = Math.min(
    SKILL_NAME_SCALE_MAX,
    Math.max(1, Math.floor(((width - SKILL_CARD_PAD) / skillTextWidth(node.name)) * 100) / 100),
  )
  const ring =
    node.look === 'sel' ? 'bg-graph-selected' : node.look === 'hit' ? 'bg-graph-person' : null

  return (
    <div
      {...frame}
      className={cn(
        'group/card absolute top-0 left-0 flex items-center justify-center',
        // 많이 축소되면 크게 보이는 강조 카드 (GraphController가 data-enlarged를 주고 키움)
        hovered ? 'z-50' : 'data-enlarged:z-40',
      )}
    >
      {/* 흐린 카드도 뒤 선이 비치지 않게 그래프 바탕색을 한 겹 깔고 그 위에서만 흐리게. 호버 배율도 바탕과 같이 */}
      <div
        className={cn(
          'shrink-0 transition-transform duration-150 ease-out',
          HEXAGON,
          node.look === 'dim' && 'bg-surface',
          // 강조로 이미 커진 카드는 호버 배율을 더하지 않음 (보이는 카드가 누르는 자리 · 옆 카드 자리를 넘지 않게)
          hovered && 'scale-[1.08] group-data-enlarged/card:scale-100',
        )}
      >
        <div
          style={{
            width: 'auto',
            minWidth: width,
            height,
          }}
          className={cn(
            'flex shrink-0 items-center justify-center',
            HEXAGON,
            ring ?? 'bg-graph-skill',
            ring ? 'p-0.75' : 'p-[1.5px]',
            node.look === 'dim' && 'opacity-20',
          )}
        >
          <span
            className={cn(
              'flex size-full items-center justify-center bg-graph-skill-subtle px-5',
              HEXAGON,
            )}
          >
            <span
              style={{
                fontSize: `calc(var(--text-title-panel) * min(var(--name-scale, 1), ${nameScaleMax}))`,
              }}
              className="text-title-panel leading-none whitespace-nowrap text-primary"
            >
              {node.name}
            </span>
          </span>
        </div>
      </div>
    </div>
  )
}
