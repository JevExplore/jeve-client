import type { Ref } from 'react'

import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'

import { COMPARE_MAX, type CompareSelection } from '../../hooks/useCompareSelection'

/** 목록에서 연 상세의 자리. 옆 사람으로 옮길 때 씀 */
export interface DetailPosition {
  /** 0부터 */
  index: number
  total: number
  onMove: (step: 1 | -1) => void
}

interface DetailActionsProps {
  /** 지금 보는 사람. 이름을 아직 모르면 null */
  person: { id: string; name: string } | null
  compared?: CompareSelection
  position?: DetailPosition
  closeRef: Ref<HTMLButtonElement>
  onClose: () => void
}

const ROUND =
  'flex size-8 items-center justify-center rounded-full text-icon-primary transition-colors focus-visible:outline-2 focus-visible:outline-focus'

/**
 * 인물 상세 오른쪽 위 — 비교에 담기, 이전 · 다음 인물, 닫기
 * 사람을 옮겨도 버튼 자리가 그대로라 마우스를 안 움직이고 이어서 볼 수 있음
 */
export default function DetailActions({
  person,
  compared,
  position,
  closeRef,
  onClose,
}: DetailActionsProps) {
  const added = person !== null && compared?.ids.has(person.id) === true
  const full = compared?.full === true && !added
  return (
    <div className="absolute top-4.5 right-4.5 z-20 flex items-center gap-2 sm:top-5.5 sm:right-5.5">
      {compared && (
        <button
          type="button"
          disabled={person === null || full}
          title={full ? `${COMPARE_MAX}명까지 비교할 수 있어요` : undefined}
          onClick={() => person && compared.toggle(person)}
          className={cn(
            'h-8 rounded-full border px-3 text-small-medium transition-colors focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-40',
            added
              ? 'border-transparent bg-chip-selected text-primary'
              : 'border-divider bg-surface text-secondary enabled:hover:bg-subtle enabled:hover:text-primary',
          )}
        >
          {added ? '비교에서 빼기' : '비교에 담기'}
        </button>
      )}
      {position && (
        <div
          role="group"
          aria-label="결과 인물 이동"
          className="flex items-center rounded-full border border-divider bg-surface"
        >
          <MoveButton step={-1} position={position} />
          <span
            role="status"
            className="min-w-10 text-center text-small text-secondary tabular-nums"
          >
            {position.index + 1}/{position.total}
          </span>
          <MoveButton step={1} position={position} />
        </div>
      )}
      <button
        ref={closeRef}
        type="button"
        aria-label="닫기"
        onClick={onClose}
        data-autofocus
        className={cn(ROUND, 'shadow-sm border border-divider bg-surface hover:bg-subtle')}
      >
        <Icon name="x" />
      </button>
    </div>
  )
}

function MoveButton({
  step,
  position: { index, total, onMove },
}: {
  step: 1 | -1
  position: DetailPosition
}) {
  const end = step === 1 ? index >= total - 1 : index <= 0
  return (
    <button
      type="button"
      aria-label={step === 1 ? '다음 인물' : '이전 인물'}
      aria-keyshortcuts={step === 1 ? 'ArrowRight' : 'ArrowLeft'}
      title={step === 1 ? '다음 인물 (→)' : '이전 인물 (←)'}
      // disabled로 막으면 끝에 닿을 때 누르던 버튼의 포커스가 사라짐
      aria-disabled={end}
      onClick={() => {
        if (!end) onMove(step)
      }}
      className={cn(ROUND, end ? 'cursor-default opacity-30' : 'hover:bg-subtle')}
    >
      <Icon name={step === 1 ? 'chevron-right' : 'chevron-left'} size={16} />
    </button>
  )
}
