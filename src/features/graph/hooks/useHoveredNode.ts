import { useEffect, useRef, useState } from 'react'

/** 그래프 노드에 마우스가 이만큼(ms) 머물러야 강조 · 말풍선을 띄움 — 훑고 지나갈 때 화면이 번쩍거리지 않게 */
const SHOW_DELAY = 150

/**
 * 말풍선 · 강조를 띄울 노드 (그래프 · 결과 인물 줄에 마우스를 올리거나 포커스한 사람)
 * 결과 인물 줄은 바로(hover · unhover), 그래프 노드는 머물 때만 띄우고(hoverSoon) 나가면 바로 지움(unhoverSoon)
 * 그래프 노드에서 줄로 빠르게 옮기면 노드의 '나감'이 줄의 '들어옴'보다 늦게 올 수 있어,
 * '나감'은 그 노드가 아직 말풍선 주인(또는 띄우려고 기다리는 노드)일 때만 처리함
 */
export function useHoveredNode() {
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  /** 지금 띄운 노드 — 타이머 안에서 최신 값을 봄 */
  const shownRef = useRef<string | null>(null)
  /** 머물기를 기다리는 노드 */
  const pendingRef = useRef<string | null>(null)
  const showTimerRef = useRef(0)

  useEffect(() => () => window.clearTimeout(showTimerRef.current), [])

  const show = (id: string | null) => {
    shownRef.current = id
    setHoveredId(id)
  }
  const cancelPending = () => {
    window.clearTimeout(showTimerRef.current)
    pendingRef.current = null
  }

  return {
    hoveredId,
    /** 바로 띄움 (결과 인물 줄) */
    hover: (id: string) => {
      cancelPending()
      show(id)
    },
    unhover: (id: string) => {
      if (shownRef.current !== id) return
      cancelPending()
      show(null)
    },
    /** 머물면 띄움 (그래프 노드) */
    hoverSoon: (id: string) => {
      cancelPending()
      if (shownRef.current === id) return
      pendingRef.current = id
      showTimerRef.current = window.setTimeout(() => {
        pendingRef.current = null
        show(id)
      }, SHOW_DELAY)
    },
    /** 나가면 바로 지움 — 기다리던 중이면 띄우지 않음 */
    unhoverSoon: (id: string) => {
      if (pendingRef.current === id) cancelPending()
      if (shownRef.current === id) show(null)
    },
  }
}
