import { useId } from 'react'

import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'

import type { QueryResult, QueryScope } from '../../types'
import QueryItemList from './QueryItemList'

interface QueryResultPanelProps {
  question: string
  scope: QueryScope
  items: QueryResult['items']
  selectedId: string | null
  /** 답 목록에서 사람을 누름 — 그래프 · 카드에서 그 사람을 고름 */
  onSelect: (id: string) => void
  onClear: () => void
  className?: string
}

const SCOPE_LABEL: Record<QueryScope, string> = {
  result: '결과 안에서',
  all: '전체 그래프에서',
}

/**
 * 그래프 위 질의 결과 (graph-lab '질의 결과') — 물은 것 · 찾은 범위 · 답 목록 · 강조 지우기
 * 전체 그래프에서 찾았으면 결과 인물과 다른 참여자를 나눠 보여 줌
 */
export default function QueryResultPanel({
  question,
  scope,
  items,
  selectedId,
  onSelect,
  onClear,
  className,
}: QueryResultPanelProps) {
  const titleId = useId()
  const inResult = items.filter((item) => item.inResult)
  const others = items.filter((item) => !item.inResult)
  const grouped = scope === 'all'

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        'flex min-h-0 w-72 flex-col gap-2 rounded-lg border border-subtle bg-surface p-4 shadow-popover *:shrink-0 *:last:shrink',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={titleId} className="text-body-strong text-primary">
          질의 결과 <span className="text-brand">{items.length}명</span>
        </h2>
        <button
          type="button"
          onClick={onClear}
          className="flex items-center gap-1 rounded-xs text-small-medium text-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-focus"
        >
          <Icon name="x" size={14} />
          강조 지우기
        </button>
      </div>
      <p className="flex min-w-0 items-center gap-1.5">
        <span className="shrink-0 rounded-full bg-subtle px-2 py-0.5 text-caption-strong text-secondary">
          {SCOPE_LABEL[scope]}
        </span>
        <span title={question} className="truncate text-small text-secondary">
          {question}
        </span>
      </p>
      {items.length === 0 ? (
        <p className="text-small text-placeholder">
          맞는 사람이 없어요. 기술 · 역할 · 사업 이름을 넣어 물어보세요.
        </p>
      ) : (
        <div className="-mx-2 flex max-h-56 min-h-0 flex-col gap-1 overflow-y-auto">
          <QueryItemList
            title={grouped ? '결과 인물' : undefined}
            items={inResult}
            selectedId={selectedId}
            onSelect={onSelect}
          />
          <QueryItemList
            title={grouped ? '다른 참여자' : undefined}
            items={others}
            selectedId={selectedId}
            onSelect={onSelect}
          />
        </div>
      )}
    </section>
  )
}
