import { useId, useState } from 'react'

import { SearchField } from '@/common/components'

import type { CardKind } from '../../constants'
import type { FacetOption } from '../../utils/graph-filter'
import KindMark from '../shared/KindMark'
import ToggleChip from '../shared/ToggleChip'

/** 접혀 있을 때 보이는 칩 수 */
const SHOWN = 5
/** 칩이 이보다 많으면 검색창을 둠 */
const SEARCH_FROM = 10

interface FacetSectionProps {
  title: string
  /** 제목 앞 표시 (그래프 카드 종류) */
  kind: CardKind
  options: FacetOption[]
  /** 꺼 둔 값 */
  off: string[]
  onChange: (off: string[]) => void
  /** 아직 칩이 없을 때 안내 */
  emptyHint: string
}

/**
 * 필터 한 섹션 — 그래프에서 만든 칩. 처음엔 다 켜져 있고 누르면 끔
 * 많으면 앞 5개만 보이고 '+N개 더'로 제자리에서 펼침, 10개가 넘으면 검색창
 */
export default function FacetSection({
  title,
  kind,
  options,
  off,
  onChange,
  emptyHint,
}: FacetSectionProps) {
  const titleId = useId()
  const [expanded, setExpanded] = useState(false)
  const [query, setQuery] = useState('')

  const searchable = options.length > SEARCH_FROM
  const keyword = searchable ? query.trim().toLowerCase() : ''
  const matched = keyword
    ? options.filter((option) => option.label.toLowerCase().includes(keyword))
    : options
  const shown = keyword || expanded ? matched : matched.slice(0, SHOWN)
  const hiddenCount = matched.length - shown.length

  const toggle = (value: string) =>
    onChange(off.includes(value) ? off.filter((v) => v !== value) : [...off, value])

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2.5">
      <h3 id={titleId} className="flex items-center gap-2 text-body-strong text-primary">
        <KindMark kind={kind} />
        {title}
      </h3>
      {options.length === 0 ? (
        <p className="text-caption text-placeholder">{emptyHint}</p>
      ) : (
        <>
          {searchable && (
            <SearchField
              aria-label={`${title} 찾기`}
              placeholder={`${title} 찾기`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-9 w-full"
            />
          )}
          <div
            role="group"
            aria-labelledby={titleId}
            className="flex flex-wrap items-center gap-1.5"
          >
            {shown.map((option) => (
              <ToggleChip
                key={option.value}
                selected={!off.includes(option.value)}
                onClick={() => toggle(option.value)}
              >
                {option.label}
              </ToggleChip>
            ))}
            {!keyword && (hiddenCount > 0 || expanded) && (
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((open) => !open)}
                className="rounded-xs px-1 text-small-medium text-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-focus"
              >
                {expanded ? '접기' : `+${hiddenCount}개 더`}
              </button>
            )}
            {keyword && matched.length === 0 && (
              <p className="text-caption text-placeholder">맞는 항목이 없어요</p>
            )}
          </div>
        </>
      )}
    </section>
  )
}
