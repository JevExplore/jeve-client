import radioDefault from '@/assets/radio/default.svg'
import { Badge, Icon, Radio } from '@/common/components'
import { cn } from '@/common/utils/cn'

import type { PieceChoice, ReviewPiece } from '../../types'
import type { PickedMaster } from './MasterPickerDialog'
import NumberKey from './NumberKey'

interface PieceIssueProps {
  /** ① ② … */
  marker: string
  name: string
  piece: ReviewPiece
  /** 첫 후보를 고르는 숫자 키 (앞 조각의 후보에 이어서 매김) */
  firstNumber: number
  value: PieceChoice
  onChange: (value: PieceChoice) => void
  /** '마스터에서 고르기' 버튼을 보여 줌 (라디오가 아니라 창을 여는 버튼) */
  pickFromMaster?: boolean
  /** 마스터에서 고른 항목. 있으면 '마스터에서 고르기' 대신 이 항목 칸이 보임 */
  picked?: PickedMaster
  /** 마스터 고르기 창을 엶 ('마스터에서 고르기' 버튼, 고른 칸의 '다시 고르기') */
  onRepick?: () => void
}

/** 역할 · 기술 — 골라야 할 조각 하나의 후보 목록 + 해당 없음 · 마스터에서 고르기 · 수정 요청 */
export default function PieceIssue({
  marker,
  name,
  piece,
  firstNumber,
  value,
  onChange,
  pickFromMaster = false,
  picked,
  onRepick,
}: PieceIssueProps) {
  const candidates = piece.candidates ?? []
  const extraOptions = [
    ['none', '해당 없음'],
    ['not-listed', '목록에 없음 · 수정 요청'],
  ] as const satisfies readonly (readonly [PieceChoice, string])[]

  const renderExtra = ([optionValue, label]: (typeof extraOptions)[number]) => (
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
  )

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

      {candidates.map((c, index) => {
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
                ? 'border-thick border-brand bg-surface'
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
            <NumberKey number={firstNumber + index} />
          </Radio>
        )
      })}

      {picked && (
        <Radio
          name={name}
          value={picked.code}
          checked={value === picked.code}
          onChange={() => onChange(picked.code)}
          className={cn(
            'flex gap-2.5 rounded-control px-3 py-2 transition-colors',
            value === picked.code
              ? 'border-thick border-brand bg-surface'
              : 'border border-subtle bg-surface hover:border-strong',
          )}
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="shrink-0 text-badge text-placeholder">{picked.code}</span>
              <span
                className={cn(
                  'truncate text-primary',
                  value === picked.code ? 'text-body-strong' : 'text-body',
                )}
              >
                {picked.name}
              </span>
            </span>
            <span className="truncate text-caption text-secondary">
              {['마스터에서 고름', picked.category].filter(Boolean).join(' · ')}
            </span>
          </span>
          <button
            type="button"
            onClick={(event) => {
              // 칸(label)을 누른 것으로 번지지 않게
              event.preventDefault()
              onRepick?.()
            }}
            className="shrink-0 self-start rounded-xs text-small-strong text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            다시 고르기
          </button>
          <NumberKey number={firstNumber + candidates.length} />
        </Radio>
      )}

      <div className="flex flex-wrap gap-x-4.5 gap-y-1.5 px-3 py-1">
        {renderExtra(extraOptions[0])}
        {/*
          창만 여는 동작이라 라디오가 아니라 버튼 (화살표는 라디오끼리만 옮겨 다녀서 이 칸은 건너뜀).
          다른 칸과 모양을 맞추려고 빈 라디오 동그라미를 장식으로 그림. 고른 뒤에는 고른 칸의 '다시 고르기'로
        */}
        {pickFromMaster && !picked && (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={onRepick}
            className="inline-flex items-center gap-1.5 rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <img src={radioDefault} alt="" width={16} height={16} className="shrink-0" />
            <span className="text-small text-secondary">마스터에서 고르기</span>
            <Icon name="chevron-right" size={14} className="shrink-0 text-icon-default" />
          </button>
        )}
        {renderExtra(extraOptions[1])}
      </div>
    </fieldset>
  )
}
