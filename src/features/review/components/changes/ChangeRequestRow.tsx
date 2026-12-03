import { Avatar, TABLE_ROW } from '@/common/components'
import { cn } from '@/common/utils/cn'
import { REVIEW_TYPE_LABEL } from '@/common/types/review'

import { useActorLabel } from '../../hooks/useActorLabel'
import type { ChangeRequestItem } from '../../types'

interface ChangeRequestRowProps {
  item: ChangeRequestItem
  /** 전체 탭에서는 표기 아래에 유형을 붙여 보여줌 */
  showType: boolean
}

/** Figma User2 / 수정 요청 표의 한 줄 (511:7084) — 읽기 전용 */
export default function ChangeRequestRow({ item, showType }: ChangeRequestRowProps) {
  const actorLabel = useActorLabel()
  const actor = actorLabel(item.actor)
  const context = [showType && REVIEW_TYPE_LABEL[item.type], item.context]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className={cn(TABLE_ROW, 'bg-surface')}>
      <div className="flex w-37.5 shrink-0 items-center gap-2.5">
        <Avatar name={item.person} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-body-medium text-primary">{item.person}</span>
          <span className="truncate text-caption text-placeholder">{item.rowCode}</span>
        </div>
      </div>

      <div className="flex max-w-55 min-w-0 flex-1 flex-col">
        <span title={item.source} className="truncate text-body-strong text-primary">
          {item.source}
        </span>
        <span title={context} className="truncate text-caption text-placeholder">
          {context}
        </span>
      </div>

      {/* 메모가 길면 한 줄에서 잘리고, 마우스를 올리면 전체가 보임 */}
      <p title={item.note || undefined} className="min-w-0 flex-1 truncate text-body text-primary">
        {item.note || <span className="text-placeholder">메모 없음</span>}
      </p>

      {/* 계정 id를 이름 대신 보여줄 때도 마우스를 올리면 전체 값이 보임 */}
      <span
        title={item.actor || undefined}
        className="w-23 shrink-0 truncate text-small-strong text-primary"
      >
        {actor || <span className="text-placeholder">—</span>}
      </span>
    </div>
  )
}
