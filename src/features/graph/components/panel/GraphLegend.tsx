import { CARD_KIND_LABEL, type CardKind } from '../../constants'
import KindMark from '../shared/KindMark'

const KINDS: CardKind[] = ['result', 'person', 'project', 'business', 'client', 'skill']

/** Figma Legend (82:233) — 카드 종류 */
export default function GraphLegend() {
  return (
    <ul
      aria-label="그래프 범례"
      className="flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-1.5"
    >
      {KINDS.map((kind) => (
        <li key={kind} className="flex items-center gap-1.5 text-small text-secondary">
          <KindMark kind={kind} />
          {CARD_KIND_LABEL[kind]}
        </li>
      ))}
      {/* 빨간 점선 — 검색 결과(질의 중이면 그 답)의 근거가 된 연결 */}
      <li className="flex items-center gap-1.5 text-small text-secondary">
        <span aria-hidden className="w-3.5 shrink-0 border-t-2 border-dashed border-graph-person" />
        검색 근거
      </li>
    </ul>
  )
}
