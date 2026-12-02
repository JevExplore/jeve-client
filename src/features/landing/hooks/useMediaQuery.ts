import { useSyncExternalStore } from 'react'

/** CSS 미디어 쿼리가 맞는지 (창 크기 · 설정이 바뀌면 다시 그림) */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const mq = matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => matchMedia(query).matches,
  )
}
