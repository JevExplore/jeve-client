import { Radio } from '@/common/components'
import { cn } from '@/common/utils/cn'

import type { PieceChoice, ReviewCandidate } from '../../types'
import type { PickedMaster } from './MasterPickerDialog'

interface CandidateCardsProps {
  name: string
  candidates: ReviewCandidate[]
  value: PieceChoice
  /** 이미 고른 카드를 다시 눌러도 부름 */
  onChange: (value: PieceChoice) => void
  /** '마스터에서 고르기' 칸을 보여 줌 (누르면 마스터 고르기를 엶) */
  pickFromMaster?: boolean
  /** 마스터에서 고른 항목. 있으면 '마스터에서 고르기' 칸이 이 항목으로 바뀜 */
  picked?: PickedMaster | null
  /** 고른 프로젝트 칸의 '다시 고르기' — 마스터 고르기를 다시 엶 */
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
    // 마스터 칸: 고르기 전엔 '마스터에서 고르기'(창을 엶), 고른 뒤엔 그 항목
    ...(picked
      ? [
          {
            value: picked.code,
            title: `${picked.code} ${picked.name}`,
            reason: ['마스터에서 고름', picked.category].filter(Boolean).join(' · '),
            score: null,
          },
        ]
      : pickFromMaster
        ? [
            {
              value: 'pick-master',
              title: '마스터에서 고르기',
              reason: `후보에 맞는 ${subject}가 없을 때`,
              score: '›',
            },
          ]
        : []),
    // 마지막 칸은 늘 작성자에게 수정 요청
    {
      value: 'not-listed',
      title: '목록에 없음 · 작성자에게 수정 요청',
      reason: `마스터에${pickFromMaster ? '도' : ''} 맞는 ${subject}가 없을 때`,
      score: '–',
    },
  ]

  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-body-strong text-primary">Jev 후보 · 하나를 골라 주세요</h3>
      {options.map((option) => {
        const checked = option.value === value
        return (
          <Radio
            key={option.value}
            name={name}
            value={option.value}
            checked={checked}
            onChange={() => onChange(option.value)}
            // 이미 고른 카드를 누르면 change가 안 나서 따로 알림
            onClick={() => {
              if (checked) onChange(option.value)
            }}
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
          </Radio>
        )
      })}
    </section>
  )
}
