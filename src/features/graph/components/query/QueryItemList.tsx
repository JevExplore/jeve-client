import { useId } from 'react'

import { cn } from '@/common/utils/cn'

import type { QueryResult } from '../../types'

type Item = QueryResult['items'][number]

/** 질의 답 한 묶음 — 제목(전체에서 찾았을 때) + 누르면 그 사람을 고르는 목록 */
export default function QueryItemList({
  title,
  items,
  selectedId,
  onSelect,
}: {
  title?: string
  items: Item[]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const titleId = useId()
  if (items.length === 0) return null

  return (
    <div className="flex flex-col">
      {title && (
        <h3 id={titleId} className="px-2 pt-1 pb-0.5 text-caption-strong text-placeholder">
          {title} {items.length}명
        </h3>
      )}
      <ul aria-labelledby={title ? titleId : undefined} className="flex flex-col">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              aria-pressed={item.id === selectedId}
              onClick={() => onSelect(item.id)}
              title={item.label}
              className={cn(
                'w-full truncate rounded-md px-2 py-1.5 text-left text-small text-primary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-focus',
                item.id === selectedId && 'bg-subtle',
              )}
            >
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
