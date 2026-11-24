import { Badge, Radio } from '@/common/components'
import { cn } from '@/common/utils/cn'

import type { PieceChoice, ReviewPiece } from '../../types'

interface PieceIssueProps {
  /** ① ② … */
  marker: string
  name: string
  piece: ReviewPiece
  value: PieceChoice
  onChange: (value: PieceChoice) => void
}

/** 역할 · 기술 — 골라야 할 조각 하나의 후보 목록 + 해당 없음 · 목록에 없음 */
export default function PieceIssue({ marker, name, piece, value, onChange }: PieceIssueProps) {
  const candidates = piece.candidates ?? []

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 flex w-full items-center gap-1.5">
        <span className="text-label-strong text-brand">{marker}</span>
        <span className="min-w-0 flex-1 truncate text-body-strong text-primary">
          &apos;{piece.text}&apos;
        </span>
        {/* Jev가 자동 확정하지 못한 조각이라 늘 표시 (Figma와 같음) */}
        <Badge tone="danger" className="rounded-full">
          확률 낮음
        </Badge>
      </legend>

      {candidates.map((c) => {
        const optionValue = c.code ?? c.label
        const checked = optionValue === value
        return (
          <Radio
            key={optionValue}
            name={name}
            value={optionValue}
            checked={checked}
            onChange={() => onChange(optionValue)}
            className={cn(
              'flex gap-2.5 rounded-control px-3 py-2 transition-colors',
              checked
                ? 'border-thick border-brand bg-brand-subtle'
                : 'border border-subtle bg-surface hover:border-strong',
            )}
          >
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              {c.code && <span className="shrink-0 text-badge text-placeholder">{c.code}</span>}
              <span
                className={cn('truncate text-primary', checked ? 'text-body-strong' : 'text-body')}
              >
                {c.label}
              </span>
            </span>
            <span
              className={cn(
                'shrink-0',
                checked ? 'text-small-strong text-brand' : 'text-small text-placeholder',
              )}
            >
              {(c.score / 100).toFixed(2)}
            </span>
          </Radio>
        )
      })}

      <div className="flex gap-4.5 px-3 py-1">
        {(
          [
            ['none', '해당 없음'],
            ['not-listed', '목록에 없음'],
          ] as const
        ).map(([optionValue, label]) => (
          <Radio
            key={optionValue}
            name={name}
            value={optionValue}
            checked={value === optionValue}
            onChange={() => onChange(optionValue)}
            className="gap-1.5"
          >
            <span className="text-small text-secondary">{label}</span>
          </Radio>
        ))}
      </div>
    </fieldset>
  )
}
