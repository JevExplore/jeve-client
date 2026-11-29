import { useEffect, useState } from 'react'

/**
 * active가 delay(ms) 넘게 이어질 때만 true. false가 되면 바로 false
 * 응답이 빨리 오면 로딩 표시(스켈레톤 등)가 번쩍이고 사라지지 않게
 */
export function useShowAfter(active: boolean, delay: number) {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => setShown(true), delay)
    return () => {
      clearTimeout(timer)
      setShown(false)
    }
  }, [active, delay])

  return active && shown
}
