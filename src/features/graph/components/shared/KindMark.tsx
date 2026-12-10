import { cn } from '@/common/utils/cn'

import type { CardKind } from '../../constants'

/** 카드를 줄인 표시 — NodeCard와 같은 테두리 색 · 옅은 바탕 · 모서리 (작은 크기라 모서리는 한 단계씩 줄임) */
const MARK: Record<Exclude<CardKind, 'skill'>, string> = {
  result: 'h-2.5 w-3.5 rounded-full border-2 border-graph-person-line bg-graph-person-subtle',
  person: 'h-2.5 w-3.5 rounded-full border-2 border-strong bg-surface',
  project: 'size-2.5 border-2 border-graph-project bg-graph-project-subtle',
  program: 'h-2.5 w-3.5 rounded-xs border-2 border-graph-business bg-graph-business-subtle',
  client: 'h-2.5 w-3.5 rounded-sm border-2 border-graph-client bg-graph-client-subtle',
  domain: 'h-2.5 w-3.5 rounded-xs border-2 border-strong bg-surface',
}

/** 육각형 (SkillCard와 같은 비율) */
const HEXAGON = '[clip-path:polygon(25%_0,75%_0,100%_50%,75%_100%,25%_100%,0_50%)]'

/** 그래프 카드 종류 표시 — 필터 섹션 제목 · 2.5D 층 이름표가 같이 씀 */
export default function KindMark({ kind, className }: { kind: CardKind; className?: string }) {
  if (kind === 'skill') {
    // 기술 카드처럼 바깥 보라 육각형 위에 옅은 보라 육각형을 한 겹 더 깔아 테두리처럼 보이게
    return (
      <span
        aria-hidden
        className={cn('flex h-2.5 w-3.5 shrink-0 bg-graph-skill p-[1.5px]', HEXAGON, className)}
      >
        <span className={cn('size-full bg-graph-skill-subtle', HEXAGON)} />
      </span>
    )
  }
  return <span aria-hidden className={cn('shrink-0', MARK[kind], className)} />
}
