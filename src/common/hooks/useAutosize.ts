import { useLayoutEffect, type RefObject } from 'react'

/** 글이 늘면 textarea 높이도 같이 늘림. maxHeight(px)를 넘으면 안에서 스크롤 */
export function useAutosize(
  ref: RefObject<HTMLTextAreaElement | null>,
  value: string,
  maxHeight: number,
) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`
  }, [ref, value, maxHeight])
}
