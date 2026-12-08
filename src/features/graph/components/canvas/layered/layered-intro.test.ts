import { describe, expect, it } from 'vitest'

import { introCamera, introEdges, introLayer, layerDistance } from './layered-intro'
import { LAYERS } from './layered-layout'

describe('입장 애니메이션 진행도', () => {
  it('가운데 층(work)에서 떨어진 층 수를 셈', () => {
    expect(layerDistance('work')).toBe(0)
    expect(layerDistance('client')).toBe(1)
    expect(layerDistance('people')).toBe(1)
    expect(layerDistance('domain')).toBe(2)
    expect(layerDistance('skill')).toBe(2)
  })

  it('시작은 모두 가운데에 모여 있고 안 보임', () => {
    for (const { id } of LAYERS) {
      const t = introLayer(0, id)
      if (id !== 'work') expect(t.rise).toBe(0)
      expect(t.spread).toBe(0)
      expect(t.planeAlpha).toBe(0)
      expect(t.nodeAlpha).toBe(0)
      expect(t.labelAlpha).toBe(0)
    }
    expect(introEdges(0)).toEqual({ progress: 0, alpha: 0 })
    expect(introCamera(0)).toBe(0)
  })

  it('끝나면 모두 최종 값', () => {
    for (const { id } of LAYERS) {
      const t = introLayer(1, id)
      expect(t.rise).toBeCloseTo(1)
      expect(t.scale).toBeCloseTo(1)
      expect(t.spread).toBeCloseTo(1)
      expect(t.planeAlpha).toBe(1)
      expect(t.nodeAlpha).toBe(1)
      expect(t.labelAlpha).toBe(1)
    }
    expect(introEdges(1)).toEqual({ progress: 1, alpha: 1 })
    expect(introCamera(1)).toBe(1)
  })

  it('펼치기 전엔 가운데 판 한 장만 보임', () => {
    for (const { id } of LAYERS) {
      const t = introLayer(0.14, id)
      if (id === 'work') expect(t.planeAlpha).toBe(1)
      else expect(t.planeAlpha).toBe(0)
    }
  })

  it('카드는 판이 거의 다 펼쳐진 뒤에 나옴', () => {
    for (const { id } of LAYERS) {
      expect(introLayer(0.45, id).nodeAlpha).toBe(0)
      expect(introLayer(0.45, id).rise).toBeGreaterThan(0.9)
    }
    expect(introEdges(0.45).alpha).toBe(0)
  })

  it('바깥 층일수록 늦게 갈라지고 늦게 퍼짐', () => {
    const raw = 0.2
    expect(introLayer(raw, 'client').rise).toBeGreaterThan(introLayer(raw, 'domain').rise)
    expect(introLayer(0.6, 'work').spread).toBeGreaterThan(introLayer(0.6, 'people').spread)
    expect(introLayer(0.6, 'people').spread).toBeGreaterThan(introLayer(0.6, 'skill').spread)
  })

  it('처음 10%는 정면 시선을 유지', () => {
    expect(introCamera(0.1)).toBe(0)
    expect(introCamera(0.5)).toBeGreaterThan(0)
  })
})
