import { useState } from 'react'

import { SidePanel } from '@/common/components'

import type { PieceChoice, ReviewItem } from '../../types'
import { reviewKey } from '../../utils'
import ReviewDetailPanel from './ReviewDetailPanel'

interface ReviewDetailDrawerProps {
  /** 고른 항목. 없으면 패널이 오른쪽으로 밀려 나감 */
  item: ReviewItem | null
  onClose: () => void
  onResolve: (item: ReviewItem, choices: Record<number, PieceChoice>, addAlias: boolean) => void
  onMove: (step: 1 | -1) => void
  submitting?: boolean
  errorMessage?: string
}

/** 오른쪽 검토 패널 — 열 때 밀려 들어오고 닫을 때 밀려 나감 */
export default function ReviewDetailDrawer({
  item,
  onClose,
  onResolve,
  onMove,
  submitting,
  errorMessage,
}: ReviewDetailDrawerProps) {
  // 닫히는 동안에도 마지막 항목을 보여줘야 해서 기억해 둠
  const [shown, setShown] = useState(item)
  if (item && item !== shown) setShown(item)

  const open = item !== null

  return (
    <SidePanel open={open} aria-label={shown ? `${shown.rowCode} 검토` : undefined}>
      {shown && (
        <ReviewDetailPanel
          // 항목이나 카드 버전이 바뀌면(다시 불러옴) 고른 후보를 새로 시작
          key={`${reviewKey(shown)}:${shown.decisionRevision}`}
          item={shown}
          active={open}
          onClose={onClose}
          onResolve={(choices, addAlias) => onResolve(shown, choices, addAlias)}
          onMove={onMove}
          submitting={submitting}
          errorMessage={errorMessage}
        />
      )}
    </SidePanel>
  )
}
