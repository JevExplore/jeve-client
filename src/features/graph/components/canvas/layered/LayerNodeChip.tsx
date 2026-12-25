import { memo } from 'react'

import { cn } from '@/common/utils/cn'

import type { CardKind } from '../../../constants'
import type { CanvasNode, NodeLook } from '../../../utils/looks'
import ComparedMark from '../cards/ComparedMark'
import { LAYER_HOVER_ATTR, LAYER_NODE_ATTR } from './layered-scene'

/** 2D 카드(NodeCard)와 같은 색 · 모양을 작게 — 층 위에 많이 올라가서 이름 한 줄만 */
/** 기술 칩 육각형 (2D SkillCard와 같은 모양, 칩 높이에 맞춰 양끝을 10px씩 깎음) */
const HEXAGON =
  '[clip-path:polygon(10px_0,calc(100%-10px)_0,100%_50%,calc(100%-10px)_100%,10px_100%,0_50%)]'

/** 칩 모서리 — 흐린 칩 밑에 까는 바탕도 같은 모양 */
const ROUND: Record<CardKind, string> = {
  result: 'rounded-full',
  person: 'rounded-full',
  project: 'rounded-xs',
  program: 'rounded-md',
  client: 'rounded-lg',
  domain: 'rounded-md',
  skill: HEXAGON,
}

const SHELL: Record<CardKind, string> = {
  result: 'border-graph-person-line bg-graph-person-subtle',
  person: 'border-strong bg-surface',
  project: 'border-graph-project bg-graph-project-subtle',
  program: 'border-graph-business bg-graph-business-subtle',
  client: 'border-graph-client bg-graph-client-subtle',
  domain: 'border-strong bg-surface',
  skill: 'border-graph-skill/40 bg-graph-skill-subtle',
}

const LOOK: Record<NodeLook, string> = {
  normal: '',
  sel: 'border-graph-selected ring-2 ring-graph-selected shadow-popover',
  hit: 'border-graph-person ring-2 ring-graph-person',
  // 이어진 인물 — 새 색 없이 제 테두리를 진하게 (NEAR)
  near: '',
  dim: 'opacity-20',
}

/** 이어진 인물 — 결과 인물은 빨강을 꽉 채워, 다른 참여자는 회색 테두리 · 글자를 진하게 */
const NEAR: Partial<Record<CardKind, string>> = {
  result: 'border-graph-person shadow-card',
  person: 'border-strong shadow-card',
}

/** 글자 굵기 — 위층(조직)일수록 굵게, 결과 인물은 굵게 */
const TEXT: Record<CardKind, string> = {
  result: 'text-small-strong text-primary',
  person: 'text-small text-secondary',
  project: 'text-small-strong text-primary',
  program: 'text-small-strong text-primary',
  client: 'text-small-strong text-primary',
  domain: 'text-small-strong text-primary',
  skill: 'text-small-medium text-primary',
}

interface LayerNodeChipProps {
  node: CanvasNode
  hovered: boolean
  /** 다른 층만 집중 보기 중일 때 흐리게 · 클릭 비활성 */
  muted: boolean
  /** 노드가 많은 밀집 층인지 (true일 때만 축소 보정 글자 크기 적용) */
  dense: boolean
  /** false면 점만 (다른 참여자가 많을 때 이름이 겹치지 않게) */
  showName: boolean
  onTap: (id: string, shift: boolean) => void
  onHover: (id: string) => void
  onUnhover: (id: string) => void
}

/**
 * 2.5D 층 위의 노드 — 자리는 LayeredScene이 화면 좌표로 옮김 (앞쪽일수록 크고 진하게)
 * 키보드로는 오른쪽 결과 인물 · 필터 패널로 같은 결과를 다룸 (2D 카드와 같음)
 */
function LayerNodeChip({
  node,
  hovered,
  muted,
  dense,
  showName,
  onTap,
  onHover,
  onUnhover,
}: LayerNodeChipProps) {
  const { cluster } = node
  const name = (
    <span
      style={
        dense
          ? { fontSize: 'calc(var(--text-small-strong) * var(--layer-text-scale, 1))' }
          : undefined
      }
      className={cn(
        'leading-tight',
        (node.card !== 'skill' || cluster) && 'truncate',
        TEXT[node.card],
        node.look === 'near' && !cluster && node.card === 'person' && 'text-primary',
        // 묶음은 다른 참여자 글자(옅은 회색) 말고 진하게 — 펼칠 수 있는 무리라 눈에 띄어야 함
        cluster && 'text-small-strong text-primary',
      )}
    >
      {cluster ? cluster.hubName : node.name}
    </span>
  )
  // 기술은 육각형 — clip-path가 테두리 · 링을 같이 잘라서 SkillCard처럼 바깥 육각형 색을 테두리로 씀
  // (선택 · 질의 일치는 바깥 색을 바꾸고 두껍게)
  const hexRing =
    node.look === 'sel' ? 'bg-graph-selected' : node.look === 'hit' ? 'bg-graph-person' : null
  return (
    <div
      {...{ [LAYER_NODE_ATTR]: node.id, ...(hovered ? { [LAYER_HOVER_ATTR]: '' } : {}) }}
      aria-hidden
      style={{ visibility: 'hidden' }}
      className={cn(
        'absolute top-0 left-0 will-change-transform [contain:layout_style]',
        muted ? 'pointer-events-none' : 'pointer-events-auto cursor-pointer',
      )}
      onClick={(event) => onTap(node.id, event.shiftKey)}
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onUnhover(node.id)}
    >
      {/* 카드는 깊이와 상관없이 불투명 (뒤 카드가 비쳐 보이지 않게). 멀고 가까움은 크기로만
          흐린 카드도 뒤 선이 비치지 않게 흰 바탕을 한 겹 깔고 그 위에서만 흐리게 (모서리는 카드 모양 그대로)
          한 층 집중 보기의 다른 층 카드(muted)는 바탕 없이 — 앞쪽 층의 흰 상자가 집중한 층을 가리지 않게 */}
      <div
        className={cn(
          'relative',
          (showName || cluster) &&
            !muted &&
            node.look === 'dim' &&
            cn('bg-surface', ROUND[node.card]),
        )}
      >
        <div
          className={cn(
            'transition-opacity',
            muted ? 'opacity-10' : node.look === 'dim' && LOOK.dim,
          )}
        >
          {showName && node.card === 'skill' && !cluster ? (
            // 기술은 이름이 길어도 다 보임 (layoutLayers의 labelWidth도 기술은 상한 없이 잡음)
            <div
              className={cn(
                'transition-transform duration-150 ease-out',
                HEXAGON,
                hexRing ?? 'bg-graph-skill',
                hexRing ? 'p-0.75' : 'p-[1.5px]',
                hovered && 'scale-[1.08]',
              )}
            >
              <div
                className={cn(
                  'flex items-center bg-graph-skill-subtle px-3 py-1 whitespace-nowrap',
                  HEXAGON,
                )}
              >
                {name}
              </div>
            </div>
          ) : showName || cluster ? (
            <div
              className={cn(
                'flex items-center gap-1.5 overflow-hidden border px-3 py-1 whitespace-nowrap shadow-float transition-transform duration-150 ease-out',
                hovered && 'scale-[1.08] shadow-popover',
                hovered ? 'max-w-[520px]' : 'max-w-[176px]',
                ROUND[node.card],
                SHELL[node.card],
                cluster && 'border-brand bg-surface shadow-selected',
                node.look !== 'dim' && LOOK[node.look],
                node.look === 'near' && !node.cluster && NEAR[node.card],
              )}
            >
              {name}
              {cluster && (
                <span
                  style={
                    dense
                      ? {
                          fontSize:
                            'calc(var(--text-caption-strong) * min(var(--layer-text-scale, 1), 1.4))',
                        }
                      : undefined
                  }
                  className="shrink-0 rounded-full bg-brand px-1.5 text-caption-strong leading-tight text-on-brand tabular-nums"
                >
                  +{cluster.count}
                </span>
              )}
            </div>
          ) : (
            // 이름 없이 점만 — 올리면 showName이 켜져 이름 카드로 바뀜
            <div className="flex size-4 items-center justify-center">
              <span className="size-2.5 rounded-full border-2 border-on-brand bg-graph-participant shadow-float" />
            </div>
          )}
        </div>
        {node.compared && !muted && <ComparedMark />}
      </div>
    </div>
  )
}

function areChipPropsEqual(prev: LayerNodeChipProps, next: LayerNodeChipProps) {
  return (
    prev.hovered === next.hovered &&
    prev.muted === next.muted &&
    prev.dense === next.dense &&
    prev.showName === next.showName &&
    prev.onTap === next.onTap &&
    prev.onHover === next.onHover &&
    prev.onUnhover === next.onUnhover &&
    prev.node.id === next.node.id &&
    prev.node.name === next.node.name &&
    prev.node.card === next.node.card &&
    prev.node.look === next.node.look &&
    prev.node.compared === next.node.compared &&
    prev.node.cluster?.hubName === next.node.cluster?.hubName &&
    prev.node.cluster?.count === next.node.cluster?.count
  )
}

export default memo(LayerNodeChip, areChipPropsEqual)
