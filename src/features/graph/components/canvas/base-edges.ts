import type { Core, EdgeSingular } from 'cytoscape'

/** 밑 캔버스에 그릴 선 모양 — 보통 선 색 · 굵기, 흐린 선 진하기 */
export interface BaseEdgeLook {
  color: string
  width: number
  dimOpacity: number
}

/** 선 한 줄을 경로에 더함 — 카드 가장자리에서 끝나게 Cytoscape가 잡은 끝점 · 휨 점을 그대로 씀 */
function tracePath(ctx: CanvasRenderingContext2D, edge: EdgeSingular) {
  const s = edge.sourceEndpoint()
  const t = edge.targetEndpoint()
  if (![s.x, s.y, t.x, t.y].every(Number.isFinite)) return
  ctx.moveTo(s.x, s.y)
  const cps = edge.controlPoints() ?? []
  if (cps.length === 0) {
    ctx.lineTo(t.x, t.y)
    return
  }
  // 휨 점이 여럿이면 점 사이 가운데를 지나는 2차 곡선을 이어 그림 (Cytoscape bezier와 같은 방식)
  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i]!
    const next = cps[i + 1]
    const end = next ? { x: (cp.x + next.x) / 2, y: (cp.y + next.y) / 2 } : t
    ctx.quadraticCurveTo(cp.x, cp.y, end.x, end.y)
  }
}

/**
 * 활성이 아닌 선(보통 · 흐림)을 카드 층 밑 캔버스에 그림 — 겹침 순서: 활성 카드 > 활성 선(Cytoscape) > 흐린 카드 > 이 선들
 * 활성 선(고르거나 올린 노드의 선 · 경로 선)은 Cytoscape가 그대로 그림
 */
export function drawBaseEdges(canvas: HTMLCanvasElement, cy: Core, look: BaseEdgeLook) {
  const ratio = window.devicePixelRatio || 1
  // 캔버스는 Cytoscape 컨테이너와 같은 크기 — DOM 크기를 읽지 않고 Cytoscape가 들고 있는 값으로 (매 프레임 리플로우 방지)
  const width = Math.round(cy.width() * ratio)
  const height = Math.round(cy.height() * ratio)
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, width, height)
  const pan = cy.pan()
  const zoom = cy.zoom()
  ctx.setTransform(ratio * zoom, 0, 0, ratio * zoom, ratio * pan.x, ratio * pan.y)
  ctx.strokeStyle = look.color
  ctx.lineWidth = look.width
  const base = cy.edges().not('.near, .path')
  for (const dim of [false, true]) {
    ctx.globalAlpha = dim ? look.dimOpacity : 1
    ctx.beginPath()
    base.forEach((edge) => {
      if (edge.hasClass('dim') === dim) tracePath(ctx, edge)
    })
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}
