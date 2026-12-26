import { useRef, useState } from 'react'

import { SidePanel } from '@/common/components'

import type { ReviewDecision } from '@/api/reviews'
import type { CreateMasterResult } from '@/features/master'

import type { ReviewItem } from '../../types'
import { reviewKey } from '../../utils'
import ReviewDetailPanel from './ReviewDetailPanel'

interface ReviewDetailDrawerProps {
  /** 고른 항목. 없으면 패널이 오른쪽으로 밀려 나감 */
  item: ReviewItem | null
  onClose: () => void
  onResolve: (item: ReviewItem, decision: ReviewDecision) => void
  onMove: (step: 1 | -1) => void
  /** 마스터 고르기 안에서 새 마스터를 만들었을 때 (저장 중 카드가 사라져도 호출됨) */
  onMasterSaved?: (result: CreateMasterResult) => void
  /** 저장 중 카드가 사라진 뒤 등록 여부를 알 수 없는 오류가 났을 때 */
  onMasterSaveUnknown?: () => void
  submitting?: boolean
  errorMessage?: string
}

/** 오른쪽 검토 패널 — 열 때 밀려 들어오고 닫을 때 밀려 나감 */
export default function ReviewDetailDrawer({
  item,
  onClose,
  onResolve,
  onMove,
  onMasterSaved,
  onMasterSaveUnknown,
  submitting,
  errorMessage,
}: ReviewDetailDrawerProps) {
  // 닫히는 동안에도 마지막 항목을 보여줘야 해서 기억해 둠
  const [shown, setShown] = useState(item)
  if (item && item !== shown) setShown(item)

  const open = item !== null
  // 패널은 카드마다 새로 만들어져서 앞 카드에서 넘어온 표시는 여기 둠
  const missedPickRef = useRef(false)

  return (
    <SidePanel open={open} aria-label={shown ? `${shown.rowCode} 검토` : undefined}>
      {shown && (
        <ReviewDetailPanel
          // 항목이나 카드 버전이 바뀌면(다시 불러옴) 고른 후보를 새로 시작
          key={`${reviewKey(shown)}:${shown.decisionRevision}`}
          item={shown}
          active={open}
          missedPickRef={missedPickRef}
          onClose={onClose}
          onResolve={(decision) => onResolve(shown, decision)}
          onMove={onMove}
          onMasterSaved={onMasterSaved}
          onMasterSaveUnknown={onMasterSaveUnknown}
          submitting={submitting}
          errorMessage={errorMessage}
        />
      )}
    </SidePanel>
  )
}
