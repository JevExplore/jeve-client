import { useEffect, useRef, useState } from 'react'

/**
 * 목록 높이에 다 들어가는 행 수 — 화면이 크면 한 페이지에 더 많이 보여줌.
 * 목록(ul)의 높이를 행(`data-row`) 한 줄 높이로 나눔. 재기 전(행이 하나도 없을 때 포함)에는 fallback을 씀
 */
export function useFitRowCount<T extends HTMLElement>(fallback: number) {
  const listRef = useRef<T>(null)
  const [count, setCount] = useState(fallback)

  useEffect(() => {
    const list = listRef.current
    if (!list) return
    let rowHeight = 0

    const measure = () => {
      // 사라지는 중인 행(inert)은 높이가 줄고 있어서 빼고 잼
      const row = list.querySelector<HTMLElement>('[data-row]:not([inert])')
      if (row?.offsetHeight) rowHeight = row.offsetHeight
      if (rowHeight === 0) return
      setCount(Math.max(1, Math.floor(list.clientHeight / rowHeight)))
    }

    measure()
    const resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(list)
    // 빈 목록에 첫 행이 들어오면 목록 크기는 그대로라 크기 감시로는 못 잼 → 행이 생기거나 빠질 때도 잼
    const rowsObserver = new MutationObserver(measure)
    rowsObserver.observe(list, { childList: true })
    return () => {
      resizeObserver.disconnect()
      rowsObserver.disconnect()
    }
  }, [])

  return [listRef, count] as const
}
