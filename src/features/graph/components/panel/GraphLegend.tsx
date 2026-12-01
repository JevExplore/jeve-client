import { CARD_KIND_LABEL, type CardKind } from '../../constants'

/** 카드 모양을 줄인 표시 (NodeCard와 같은 색 · 모양) */
const MARK: Record<CardKind, string> = {
  result: 'size-2.5 rounded-full bg-linear-to-br from-graph-person-start to-graph-person',
  person: 'size-2.5 rounded-full bg-graph-participant',
  project: 'size-2.5 border-2 border-graph-project bg-graph-project-subtle',
  program: 'h-2.5 w-3 rounded-xs border-2 border-graph-business bg-graph-business-subtle',
  client: 'size-2.5 rounded-xs bg-graph-client',
  domain: 'h-2.5 w-3 rounded-xs border-2 border-border-strong bg-surface',
  skill:
    'h-2.5 w-3 bg-graph-skill [clip-path:polygon(25%_0,75%_0,100%_50%,75%_100%,25%_100%,0_50%)]',
}

const KINDS: CardKind[] = ['result', 'person', 'project', 'program', 'client', 'skill']

/** Figma Legend (82:233) — 카드 종류 */
export default function GraphLegend() {
  return (
    <ul
      aria-label="그래프 범례"
      className="flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-1.5"
    >
      {KINDS.map((kind) => (
        <li key={kind} className="flex items-center gap-1.5 text-small text-secondary">
          <span aria-hidden className={`shrink-0 ${MARK[kind]}`} />
          {CARD_KIND_LABEL[kind]}
        </li>
      ))}
    </ul>
  )
}
