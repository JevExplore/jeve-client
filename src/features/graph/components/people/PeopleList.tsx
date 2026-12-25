import { useEffect, useRef } from 'react'

import { cn } from '@/common/utils/cn'

import type { CompareSelection } from '../../hooks/useCompareSelection'
import type { Person } from '../../types'
import PersonRow from './PersonRow'

interface PeopleListProps {
  people: Person[]
  selectedId: string | null
  /** 줄을 누름 — 고르고 상세 모달을 열거나, 이미 고른 사람이면 선택 취소 */
  onOpen: (id: string) => void
  onHover: (id: string) => void
  onUnhover: (id: string) => void
  /** 질의 중이면 답에 든 사람 (나머지 줄은 흐리게) */
  matchedIds?: Set<string> | null
  /** 그래프에서 프로젝트·기술·묶음 등을 골라 목록을 좁힌 상태 */
  scope?: { label: string; onClear: () => void } | null
  /** 목록만 스크롤하지 않고 제 높이대로 둠 (아래에 다른 내용이 이어질 때. 스크롤은 바깥 패널이 함) */
  fit?: boolean
  compared: CompareSelection
}

/**
 * 줄이 보이게 목록만 세로로 옮김. scrollIntoView는 바깥 본문까지 스크롤해서
 * (좁은 창에서 패널이 그래프 아래로 내려가면) 고를 때마다 화면이 튐
 */
function revealInList(list: HTMLElement | null, selector: string) {
  const row = list?.querySelector(selector)
  if (!list || !row) return
  const box = list.getBoundingClientRect()
  const target = row.getBoundingClientRect()
  if (target.top < box.top) list.scrollBy({ top: target.top - box.top, behavior: 'smooth' })
  else if (target.bottom > box.bottom)
    list.scrollBy({ top: target.bottom - box.bottom, behavior: 'smooth' })
}

/** Figma 오른쪽 패널 · 결과 인물 (480:6915) — 한 줄씩. 그래프에서 고른 사람 · 질의 답과 같이 움직임 */
export default function PeopleList({
  people,
  selectedId,
  onOpen,
  onHover,
  onUnhover,
  matchedIds = null,
  scope = null,
  fit = false,
  compared,
}: PeopleListProps) {
  const listRef = useRef<HTMLUListElement>(null)
  // 말풍선을 띄운 줄. 탭을 바꾸거나 패널을 접어 목록이 내려가면 줄의 '나감'이 오지 않아 직접 지움
  const hoveredRef = useRef<string | null>(null)
  const unhoverRef = useRef(onUnhover)
  useEffect(() => {
    unhoverRef.current = onUnhover
  })
  useEffect(() => {
    const unhover = unhoverRef
    const hovered = hoveredRef
    return () => {
      if (hovered.current) unhover.current(hovered.current)
    }
  }, [])

  // 목록 범위가 바뀌어 마우스를 올려 둔 행이 사라지면 onMouseLeave가 오지 않으므로 직접 강조를 끔
  useEffect(() => {
    const id = hoveredRef.current
    if (id && !people.some((person) => person.id === id)) {
      hoveredRef.current = null
      unhoverRef.current(id)
    }
  }, [people])

  // 고른 사람이 보이게 옮김. 고른 사람이 없을 때만 질의 답에 든 첫 사람으로.
  // effect를 둘로 나누면 탭을 다시 열 때 둘 다 돌아서 뒤의 스크롤이 고른 사람을 덮음
  useEffect(() => {
    const list = listRef.current
    revealInList(list, list?.querySelector('[aria-current]') ? '[aria-current]' : '[data-matched]')
  }, [selectedId, matchedIds])

  const scopeBanner = scope && (
    <div className="mb-2 flex shrink-0 items-center justify-between gap-2 rounded-md border border-brand-subtle bg-brand-subtle px-2.5 py-1.5">
      <div className="min-w-0">
        <p className="truncate text-small-strong text-primary">{scope.label}</p>
        <p className="text-caption text-secondary tabular-nums">{people.length}명 표시 중</p>
      </div>
      <button
        type="button"
        onClick={scope.onClear}
        className="shrink-0 rounded-sm bg-surface px-2 py-1 text-caption-strong text-brand transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
      >
        전체 보기
      </button>
    </div>
  )

  if (people.length === 0) {
    return (
      <div className={cn('flex flex-col', fit ? 'shrink-0' : 'min-h-0 flex-1')}>
        {scopeBanner}
        <p className="rounded-tile border border-dashed border-default px-4 py-10 text-center text-body text-placeholder">
          {scope
            ? '선택한 대상에 연결된 인물이 없어요.'
            : '조건에 맞는 사람이 없어요. 필터를 바꿔 보세요.'}
        </p>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col', fit ? 'shrink-0' : 'min-h-0 flex-1')}>
      {scopeBanner}
      <ul
        ref={listRef}
        aria-label="결과 인물"
        className="flex min-h-0 flex-1 scrollbar-on-hover flex-col gap-1 overflow-y-auto"
      >
        {people.map((person) => (
          <li key={person.id} data-matched={matchedIds?.has(person.id) || undefined}>
            <PersonRow
              person={person}
              selected={person.id === selectedId}
              dimmed={matchedIds !== null && !matchedIds.has(person.id)}
              onOpen={() => onOpen(person.id)}
              compare={{
                checked: compared.ids.has(person.id),
                disabled: compared.full && !compared.ids.has(person.id),
                onToggle: () => compared.toggle({ id: person.id, name: person.name }),
              }}
              onHoverChange={(hovered) => {
                hoveredRef.current = hovered ? person.id : null
                if (hovered) onHover(person.id)
                else onUnhover(person.id)
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
