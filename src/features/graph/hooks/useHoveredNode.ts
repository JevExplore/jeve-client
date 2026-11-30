import { useState } from 'react'

/**
 * 말풍선을 띄울 노드 (그래프 · 결과 인물 줄에 마우스를 올리거나 포커스한 사람)
 * 그래프 노드에서 줄로 빠르게 옮기면 노드의 '나감'이 줄의 '들어옴'보다 늦게 올 수 있어,
 * '나감'은 그 노드가 아직 말풍선 주인일 때만 지움
 */
export function useHoveredNode() {
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  return {
    hoveredId,
    hover: setHoveredId as (id: string) => void,
    unhover: (id: string) => setHoveredId((current) => (current === id ? null : current)),
  }
}
