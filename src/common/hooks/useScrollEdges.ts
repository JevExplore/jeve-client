import { useEffect, useState, type RefObject } from 'react'

/**
 * 가로로 넘기는 목록이 처음 · 끝에 닿았는지 (이전 · 다음 버튼을 끌 때)
 * 크기가 바뀌거나 항목 수가 바뀌면 다시 잼. 항목이 없으면 둘 다 닿은 것으로 봄
 * @param count 목록 항목 수 — 바뀌면 다시 잼
 */
export function useScrollEdges(listRef: RefObject<HTMLElement | null>, count: number) {
  const [edges, setEdges] = useState({ start: true, end: true })

  useEffect(() => {
    const list = listRef.current
    if (!list) return
    const update = () =>
      setEdges({
        start: list.scrollLeft <= 1,
        end: list.scrollLeft + list.clientWidth >= list.scrollWidth - 1,
      })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(list)
    list.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      list.removeEventListener('scroll', update)
    }
  }, [listRef, count])

  return { atStart: count === 0 || edges.start, atEnd: count === 0 || edges.end }
}
