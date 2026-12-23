import type { RemovableCondition } from '@/api/search'
import { Icon } from '@/common/components'

interface RemoveConditionNoticeProps {
  conditions: readonly RemovableCondition[]
  onRemove: (condition: RemovableCondition) => void
  /** 답을 기다리는 중이거나, 마지막 단계가 아니라 이어서 검색할 수 없을 때 */
  disabled?: boolean
}

/** 결과가 0명일 때 — 어떤 조건을 빼면 몇 명이 나오는지 보여 주고, 고르면 그 조건만 빼고 다시 검색 */
export default function RemoveConditionNotice({
  conditions,
  onRemove,
  disabled = false,
}: RemoveConditionNoticeProps) {
  const sorted = conditions.toSorted((a, b) => b.total - a.total)
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-subtle bg-surface px-6 py-5">
      <div className="flex flex-col gap-1">
        <p className="text-label-strong text-primary">조건을 모두 만족하는 사람이 없어요</p>
        <p className="text-body-medium text-secondary">
          {sorted[0]?.total
            ? '조건을 하나 빼면 이만큼 나와요. 누르면 빼고 다시 검색해요.'
            : '하나만 빼서는 맞는 사람이 없어요. 하나를 빼고 나서 더 뺄 수 있어요.'}
        </p>
      </div>
      <ul className="flex flex-wrap gap-2">
        {sorted.map((condition) => (
          <li key={condition.key} className="max-w-full">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRemove(condition)}
              className="flex max-w-full items-center gap-1.5 rounded-xl border border-subtle bg-surface py-1 pr-3 pl-2.5 text-left text-body-medium text-secondary transition-colors focus-visible:outline-2 focus-visible:outline-focus enabled:hover:border-strong enabled:hover:text-primary disabled:opacity-50"
            >
              <Icon name="minus" size={14} className="shrink-0" />
              <span className="min-w-0 break-words">{condition.label} 빼고 보기</span>
              <span className="shrink-0 text-label-strong text-primary">{condition.total}명</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
