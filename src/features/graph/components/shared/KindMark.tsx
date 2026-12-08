import { cn } from '@/common/utils/cn'

import type { CardKind } from '../../constants'

/** 카드 모양을 줄인 표시 (NodeCard와 같은 색 · 모양) */
const MARK: Record<CardKind, string> = {
  result: 'size-2.5 rounded-full bg-linear-to-br from-graph-person-start to-graph-person',
  person: 'size-2.5 rounded-full bg-graph-participant',
  project: 'size-2.5 border-2 border-graph-project bg-graph-project-subtle',
  program: 'h-2.5 w-3 rounded-xs border-2 border-graph-business bg-graph-business-subtle',
  client: 'size-2.5 rounded-xs bg-graph-client',
  domain: 'h-2.5 w-3 rounded-xs border-2 border-strong bg-surface',
  skill:
    'h-2.5 w-3 bg-graph-skill [clip-path:polygon(25%_0,75%_0,100%_50%,75%_100%,25%_100%,0_50%)]',
}

/** 그래프 카드 종류 표시 — 필터 섹션 제목 · 2.5D 층 이름표가 같이 씀 */
export default function KindMark({ kind, className }: { kind: CardKind; className?: string }) {
  return <span aria-hidden className={cn('shrink-0', MARK[kind], className)} />
}
