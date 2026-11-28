import { useEffect, useRef } from 'react'

import { IconButton } from '@/common/components'
import { useScrollEdges } from '@/common/hooks/useScrollEdges'
import { cn } from '@/common/utils/cn'

import type { Person } from '../../types'
import PersonCard from './PersonCard'

interface PersonCarouselProps {
  people: Person[]
  businessName: string
  selectedId: string | null
  /** 카드를 누름 — 고르고 상세 모달을 엶 */
  onOpen: (id: string) => void
  onHover: (id: string) => void
  onUnhover: (id: string) => void
  /** 질의 중이면 답에 든 사람 (나머지 카드는 흐리게) */
  matchedIds?: Set<string> | null
  className?: string
}

/**
 * 카드가 보이게 목록만 가로로 옮김. scrollIntoView는 바깥 본문까지 세로로 스크롤해서
 * (좁은 창에서 필터가 그래프 아래로 내려가면) 질의할 때마다 화면이 아래로 튐
 */
function revealInList(list: HTMLElement | null, selector: string) {
  const card = list?.querySelector(selector)
  if (!list || !card) return
  const box = list.getBoundingClientRect()
  const target = card.getBoundingClientRect()
  if (target.left < box.left) list.scrollBy({ left: target.left - box.left, behavior: 'smooth' })
  else if (target.right > box.right)
    list.scrollBy({ left: target.right - box.right, behavior: 'smooth' })
}

/**
 * Figma Results (82:439) — 한 번에 5장, 좌우 버튼으로 한 화면씩 넘김
 * 그래프에서 사람을 고르거나 질의하면 그 카드가 보이게 옮김
 */
export default function PersonCarousel({
  people,
  businessName,
  selectedId,
  onOpen,
  onHover,
  onUnhover,
  matchedIds = null,
  className,
}: PersonCarouselProps) {
  const listRef = useRef<HTMLUListElement>(null)
  const { atStart, atEnd } = useScrollEdges(listRef, people.length)

  // 고른 사람, 질의하면 답에 든 첫 사람이 보이게 옮김
  useEffect(() => {
    revealInList(listRef.current, '[aria-current]')
  }, [selectedId])
  useEffect(() => {
    revealInList(listRef.current, '[data-matched]')
  }, [matchedIds])

  const page = (direction: 1 | -1) =>
    listRef.current?.scrollBy({ left: direction * listRef.current.clientWidth, behavior: 'smooth' })

  return (
    <section aria-label="결과 인물" className={cn('flex items-center gap-3', className)}>
      <IconButton
        icon="chevron-left"
        aria-label="이전 인물"
        disabled={atStart}
        onClick={() => page(-1)}
      />
      {people.length === 0 ? (
        <p className="flex h-full flex-1 items-center justify-center rounded-lg border border-dashed border-default text-body text-placeholder">
          조건에 맞는 사람이 없어요. 필터를 바꿔 보세요.
        </p>
      ) : (
        <ul
          ref={listRef}
          // 5장이 간격(12px × 4)을 빼고 폭을 나눠 가짐 · 스크롤바는 숨기고 버튼으로 넘김
          className="grid h-full min-w-0 flex-1 snap-x snap-mandatory [scrollbar-width:none] auto-cols-[calc((100%-3rem)/5)] grid-flow-col gap-3 overflow-x-auto"
        >
          {people.map((person) => (
            <li
              key={person.id}
              data-matched={matchedIds?.has(person.id) || undefined}
              className="snap-start"
            >
              <PersonCard
                person={person}
                businessName={businessName}
                selected={person.id === selectedId}
                dimmed={matchedIds !== null && !matchedIds.has(person.id)}
                onOpen={() => onOpen(person.id)}
                onHoverChange={(hovered) => (hovered ? onHover(person.id) : onUnhover(person.id))}
              />
            </li>
          ))}
        </ul>
      )}
      <IconButton
        icon="chevron-right"
        aria-label="다음 인물"
        disabled={atEnd}
        onClick={() => page(1)}
      />
    </section>
  )
}
