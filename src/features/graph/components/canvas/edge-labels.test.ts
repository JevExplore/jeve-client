import cytoscape from 'cytoscape'
import { describe, expect, it } from 'vitest'

import { placeEdgeLabels } from './edge-labels'

describe('placeEdgeLabels', () => {
  it('완만한 대각선으로 연결된 4글자 역할(아키텍트)도 충분한 선 구간이 있으면 숨기지 않음', () => {
    const cy = cytoscape({
      headless: true,
      layout: { name: 'preset' },
      elements: [
        { data: { id: 'PR1', kind: 'project' }, position: { x: 0, y: 0 } },
        { data: { id: 'U1', kind: 'person' }, position: { x: 240, y: 102 } },
        {
          data: { id: 'E1', source: 'U1', target: 'PR1', label: '아키텍트' },
          classes: 'near labeled',
        },
      ],
    })

    placeEdgeLabels(cy, 'sans-serif')

    const edge = cy.getElementById('E1')
    expect(edge.hasClass('crowded')).toBe(false)
    expect(edge.data('labelAt')).toBeGreaterThan(0)
  })

  it('같은 허브에서 긴 역할(아키텍트)과 짧은 역할(PL)이 함께 떠도 둘 다 표시됨', () => {
    const cy = cytoscape({
      headless: true,
      layout: { name: 'preset' },
      elements: [
        { data: { id: 'PR1', kind: 'project' }, position: { x: 0, y: 0 } },
        { data: { id: 'U1', kind: 'person' }, position: { x: 260, y: -90 } },
        { data: { id: 'U2', kind: 'person' }, position: { x: 260, y: 90 } },
        {
          data: { id: 'E1', source: 'U1', target: 'PR1', label: 'PL' },
          classes: 'near labeled',
        },
        {
          data: { id: 'E2', source: 'U2', target: 'PR1', label: '아키텍트' },
          classes: 'near labeled',
        },
      ],
    })

    placeEdgeLabels(cy, 'sans-serif')

    expect(cy.getElementById('E1').hasClass('crowded')).toBe(false)
    expect(cy.getElementById('E2').hasClass('crowded')).toBe(false)
  })
})
