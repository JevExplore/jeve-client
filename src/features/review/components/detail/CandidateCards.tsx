import radioDefault from '@/assets/radio/default.svg'
import { Icon, Radio } from '@/common/components'
import { cn } from '@/common/utils/cn'

import type { PieceChoice, ReviewCandidate } from '../../types'
import type { PickedMaster } from './MasterPickerDialog'
import NumberKey from './NumberKey'

interface CandidateCardsProps {
  name: string
  candidates: ReviewCandidate[]
  value: PieceChoice
  onChange: (value: PieceChoice) => void
  /** '마스터에서 고르기' 버튼을 보여 줌 (라디오가 아니라 창을 여는 버튼) */
  pickFromMaster?: boolean
  /** 마스터에서 고른 항목. 있으면 '마스터에서 고르기' 버튼 대신 이 항목 칸 */
  picked?: PickedMaster | null
  /** 마스터 고르기 창을 엶 ('마스터에서 고르기' 버튼, 고른 칸의 '다시 고르기') */
  onRepick?: () => void
  /** '목록에 없음' 칸 설명에 쓰는 말 (입사 전 고객사 카드는 고객사) */
  subject?: '프로젝트' | '고객사'
}

const candidateValue = (c: ReviewCandidate) => c.code ?? c.label

/** 고객사 · 프로젝트 — 후보 카드 중 하나를 고름 (Figma Candidate Option) */
export default function CandidateCards({
  name,
  candidates,
  value,
  onChange,
  pickFromMaster = false,
  picked,
  onRepick,
  subject = '프로젝트',
}: CandidateCardsProps) {
  const options = [
    ...candidates.map((c) => ({
      value: candidateValue(c),
      title: [c.code, c.label].filter(Boolean).join(' '),
      reason: c.reason,
      score: `${Math.round(c.score)}%`,
    })),
    // 마스터에서 고른 뒤엔 그 항목도 고를 수 있는 칸
    ...(picked
      ? [
          {
            value: picked.code,
            title: `${picked.code} ${picked.name}`,
            reason: ['마스터에서 고름', picked.category].filter(Boolean).join(' · '),
            score: null,
          },
        ]
      : []),
  ]
  // 마지막 칸은 늘 작성자에게 수정 요청
  const notListed = {
    value: 'not-listed',
    title: '목록에 없음 · 작성자에게 수정 요청',
    reason: `마스터에${pickFromMaster ? '도' : ''} 맞는 ${subject}가 없을 때`,
    score: '–',
  }

  const renderOption = (option: (typeof options)[number], number?: number) => {
    const checked = option.value === value
    return (
      <Radio
        key={option.value}
        name={name}
        value={option.value}
        checked={checked}
        onChange={() => onChange(option.value)}
        className={cn(
          'flex items-start gap-3 rounded-control px-3.5 py-3 transition-colors',
          checked
            ? 'border-thick border-brand bg-subtle'
            : 'border border-subtle bg-surface hover:border-strong',
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.75">
          <span className="line-clamp-2 text-body-strong text-primary">{option.title}</span>
          {option.reason && (
            <span className="line-clamp-2 text-small text-secondary">{option.reason}</span>
          )}
        </span>
        {option.score === null ? (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={(event) => {
              // 카드(label)를 누른 것으로 번지지 않게
              event.preventDefault()
              onRepick?.()
            }}
            className="shrink-0 rounded-xs text-small-strong text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            다시 고르기
          </button>
        ) : (
          <span
            className={cn(
              'shrink-0 text-small-strong',
              checked ? 'text-brand' : 'text-placeholder',
            )}
          >
            {option.score}
          </span>
        )}
        {number !== undefined && <NumberKey number={number} />}
      </Radio>
    )
  }

  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-body-strong text-primary">Jev 후보 · 하나를 골라 주세요</h3>
      {options.map((option, index) => renderOption(option, index + 1))}
      {/*
        고른 값이 남지 않고 창만 여는 동작이라 라디오가 아니라 버튼 (화살표로 후보를 옮길 때 창이 뜨지 않게).
        다른 칸과 모양을 맞추려고 빈 라디오 동그라미를 장식으로 그림
      */}
      {pickFromMaster && !picked && (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={onRepick}
          className="flex w-full items-start gap-3 rounded-control border border-subtle bg-surface px-3.5 py-3 text-left transition-colors hover:border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <img src={radioDefault} alt="" width={16} height={16} className="shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.75">
            <span className="line-clamp-2 text-body-strong text-primary">마스터에서 고르기</span>
            <span className="line-clamp-2 text-small text-secondary">
              후보에 맞는 {subject}가 없을 때
            </span>
          </span>
          <Icon name="chevron-right" size={16} className="mt-0.5 shrink-0 text-icon-default" />
        </button>
      )}
      {renderOption(notListed)}
    </section>
  )
}
