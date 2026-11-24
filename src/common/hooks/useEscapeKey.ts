import { useEffect } from 'react'

/** 키 이벤트가 입력칸에서 났는지 (입력 중 Esc는 쓰던 내용을 지키려고 무시) */
export function isFromTextInput(event: KeyboardEvent) {
  return event.target instanceof Element && event.target.closest('input, textarea, select') !== null
}

/**
 * 패널이 열려 있는 동안 Esc로 닫기.
 * 입력칸에서 누른 Esc와 한글 조합 중 Esc는 닫지 않음 (쓰던 내용이 사라지지 않게)
 */
export function useEscapeKey(active: boolean, onEscape: () => void) {
  useEffect(() => {
    if (!active) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing || isFromTextInput(event)) return
      onEscape()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, onEscape])
}
