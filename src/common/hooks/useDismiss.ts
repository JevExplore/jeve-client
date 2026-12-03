import { useEffect, type RefObject } from 'react'

/**
 * 떠 있는 요소(메뉴 · 팝오버)를 바깥 클릭 · 스크롤 · 창 크기 변경 때 닫음.
 * 떠 있는 요소 자체와 그것을 연 요소(anchor)를 누른 건 바깥으로 보지 않음. 떠 있는 요소 안 스크롤도 닫지 않음
 */
export function useDismiss(
  floatingRef: RefObject<HTMLElement | null>,
  anchorRef: RefObject<HTMLElement | null>,
  onDismiss: () => void,
) {
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (floatingRef.current?.contains(target) || anchorRef.current?.contains(target)) return
      onDismiss()
    }
    // 떠 있는 위치가 기준 요소와 어긋나니 스크롤 · 크기 변경이면 닫음. 떠 있는 요소 안을 스크롤하는 건 그대로 둠 (긴 메뉴)
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && floatingRef.current?.contains(event.target)) return
      onDismiss()
    }
    const onResize = () => onDismiss()
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [floatingRef, anchorRef, onDismiss])
}
