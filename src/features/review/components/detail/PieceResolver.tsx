import type { PieceChoice, ReviewPiece } from '../../types'
import { pieceMarker } from '../../utils'
import type { PickedMaster } from './MasterPickerDialog'
import PieceIssue from './PieceIssue'

interface PieceResolverProps {
  name: string
  pieces: ReviewPiece[]
  choices: Record<number, PieceChoice>
  onChoose: (index: number, value: PieceChoice) => void
  /** 조각 번호 → 첫 후보를 고르는 숫자 키 */
  firstNumbers: number[]
  /** 조각마다 '목록에 없음'이 마스터 고르기를 엶 */
  pickFromMaster?: boolean
  /** 조각 번호 → 마스터에서 고른 항목 */
  picked?: Record<number, PickedMaster>
  /** 조각의 마스터 고르기를 (다시) 엶 */
  onRepick?: (index: number) => void
}

/** 역할 · 기술 — 원문 조각 · 사전으로 확정된 조각 · 골라야 할 조각들 */
export default function PieceResolver({
  name,
  pieces,
  choices,
  onChoose,
  firstNumbers,
  pickFromMaster,
  picked,
  onRepick,
}: PieceResolverProps) {
  const confirmed = pieces.filter((p) => p.confirmed).map((p) => p.confirmed)
  // 골라야 할 조각에만 ① ② 순서를 붙임
  let order = 0
  const marked = pieces.map((piece, index) => ({
    piece,
    index,
    marker: piece.confirmed ? null : pieceMarker(order++),
  }))

  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-body-strong text-primary">조각마다 하나씩 골라 주세요</h3>

      <div className="flex flex-wrap items-center gap-1.5 rounded-control bg-subtle px-3 py-2.5">
        <span className="text-small-medium text-placeholder">원문</span>
        {marked.map(({ piece, index, marker }) =>
          marker ? (
            <span
              key={index}
              className="flex items-center gap-1 rounded-sm border border-brand bg-surface px-2 py-0.75 text-small-strong"
            >
              <span className="text-primary">{piece.text}</span>
              <span className="text-brand">{marker}</span>
            </span>
          ) : (
            <span
              key={index}
              className="flex items-center gap-1 rounded-sm bg-surface px-2 py-0.75 text-small text-secondary"
            >
              <span aria-label="확정" className="text-caption-strong text-data-positive">
                ✓
              </span>
              {piece.text}
            </span>
          ),
        )}
      </div>

      {confirmed.length > 0 && (
        <p className="flex gap-2 text-small text-secondary">
          <span className="shrink-0 text-small-strong">확정</span>
          <span className="min-w-0 truncate">{[...confirmed, '사전'].join(' · ')}</span>
        </p>
      )}

      <div className="flex flex-col gap-4.5">
        {marked.map(
          ({ piece, index, marker }) =>
            marker && (
              <PieceIssue
                key={index}
                marker={marker}
                name={`${name}-${index}`}
                piece={piece}
                firstNumber={firstNumbers[index]}
                value={choices[index]}
                onChange={(value) => onChoose(index, value)}
                pickFromMaster={pickFromMaster}
                picked={picked?.[index]}
                onRepick={() => onRepick?.(index)}
              />
            ),
        )}
      </div>
    </section>
  )
}
