import { describe, expect, it } from 'vitest'

import type { GraphEdge, GraphNode } from '../../../types'
import { drawnWidth, LAYER_Y, labelWidth, layoutLayers } from './layered-layout'

const ref = (id: string) => ({ id, name: id })

const client = (id: string): GraphNode => ({
  id,
  name: id,
  kind: 'client',
  attrs: { displayName: null, abbr: null, domain: null },
})
const project = (id: string, clientId: string | null): GraphNode => ({
  id,
  name: id,
  kind: 'project',
  attrs: {
    start: null,
    end: null,
    client: clientId ? ref(clientId) : null,
    domain: null,
    program: null,
    phase: null,
    headcount: 1,
  },
})
const person = (id: string): GraphNode => ({
  id,
  name: id,
  kind: 'person',
  attrs: {
    startYm: null,
    hireYm: null,
    careerYears: null,
    projectCount: 1,
    colleagueCount: 0,
    topSkills: [],
  },
})
const skill = (id: string): GraphNode => ({
  id,
  name: id,
  kind: 'skill',
  attrs: { category: null },
})

const participated = (source: string, target: string): GraphEdge => ({
  id: `${source}-${target}`,
  type: 'PARTICIPATED_IN',
  source,
  target,
  attrs: {
    roles: [],
    techs: [],
    start: null,
    end: null,
    periods: [],
    days: null,
    durationMonths: null,
    planned: false,
  },
})
const hasSkill = (source: string, target: string): GraphEdge => ({
  id: `${source}-${target}`,
  type: 'HAS_SKILL',
  source,
  target,
  attrs: { proficiency: null, projectCount: null, declared: null },
})

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z)

describe('layoutLayers', () => {
  const nodes = [
    client('C1'),
    client('C2'),
    project('P1', 'C1'),
    project('P2', 'C1'),
    project('P3', 'C2'),
    person('A'),
    skill('S1'),
  ]
  const edges = [participated('A', 'P1'), participated('A', 'P2'), hasSkill('A', 'S1')]

  it('종류마다 제 층 높이에 놓음', () => {
    const { positions } = layoutLayers(nodes, edges)
    expect(positions.get('C1')!.y).toBe(LAYER_Y.org)
    expect(positions.get('P1')!.y).toBe(LAYER_Y.work)
    expect(positions.get('A')!.y).toBe(LAYER_Y.people)
    expect(positions.get('S1')!.y).toBe(LAYER_Y.skill)
  })

  it('프로젝트는 속성의 고객사 무리 가까이 모임 (고객사 선이 없어도)', () => {
    const { positions } = layoutLayers(nodes, edges)
    const c1 = positions.get('C1')!
    const c2 = positions.get('C2')!
    for (const id of ['P1', 'P2']) {
      const p = positions.get(id)!
      expect(dist(p, c1)).toBeLessThan(dist(p, c2))
    }
    const p3 = positions.get('P3')!
    expect(dist(p3, c2)).toBeLessThan(dist(p3, c1))
  })

  it('인재는 참여한 프로젝트들 쪽 아래에 놓음', () => {
    const { positions } = layoutLayers(nodes, edges)
    const a = positions.get('A')!
    expect(dist(a, positions.get('C1')!)).toBeLessThan(dist(a, positions.get('C2')!))
  })

  it('같은 층 이름표가 겹치지 않음', () => {
    const many = Array.from({ length: 12 }, (_, i) => project(`P${i}`, 'C1'))
    const { positions } = layoutLayers([client('C1'), ...many], [])
    const points = many.map((node) => positions.get(node.id)!)
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const a = points[i]!
        const b = points[j]!
        const width = (labelWidth(many[i]!) + labelWidth(many[j]!)) / 2
        const apart = Math.abs(a.x - b.x) >= width - 1e-6 || Math.abs(a.z - b.z) >= 56 - 1e-6
        expect(apart).toBe(true)
      }
    }
  })

  it('같은 입력이면 같은 자리', () => {
    const first = layoutLayers(nodes, edges)
    const second = layoutLayers([...nodes].reverse(), edges)
    expect([...second.positions].sort()).toEqual([...first.positions].sort())
  })

  it('판은 모든 노드를 덮음', () => {
    const { positions, halfX, halfZ } = layoutLayers(nodes, edges)
    for (const p of positions.values()) {
      expect(Math.abs(p.x)).toBeLessThan(halfX)
      expect(Math.abs(p.z)).toBeLessThan(halfZ)
    }
  })
})

describe('layoutLayers 카드 자리 폭', () => {
  it('카드가 적은 층은 그릴 때 커지는 만큼(1.45배) 자리를 잡아 같은 줄 카드가 화면에서 겹치지 않음', () => {
    const names = [
      'SK텔레콤 네트워크 운용 지원',
      'SK텔레콤 상담 지원 AI 도입',
      'SK텔레콤 TIDRA 기술지원',
      'SK텔레콤 제휴 포인트 정산',
    ]
    const projects = names.map((name, i) => ({ ...project(`P${i}`, 'C1'), name }))
    const { positions } = layoutLayers([client('C1'), ...projects], [])
    const row = projects
      .map((node) => ({ node, p: positions.get(node.id)! }))
      .sort((a, b) => a.p.z - b.p.z || a.p.x - b.p.x)
    for (let i = 1; i < row.length; i++) {
      const a = row[i - 1]!
      const b = row[i]!
      if (Math.abs(a.p.z - b.p.z) > 1e-6) continue
      const need = (drawnWidth(a.node, false) + drawnWidth(b.node, false)) / 2
      expect(b.p.x - a.p.x).toBeGreaterThanOrEqual(need - 1e-6)
    }
  })

  it('카드 적은 층은 한 고객사 프로젝트를 한 줄에 놓아 앞뒤 줄 카드가 겹치지 않음', () => {
    const projects = ['A', 'B', 'C', 'D'].map((id) => project(`P${id}`, 'C1'))
    const { positions } = layoutLayers([client('C1'), ...projects], [])
    const zs = new Set(projects.map((node) => Math.round(positions.get(node.id)!.z)))
    expect(zs.size).toBe(1)
  })

  it('밀집 층(12개 초과)은 1.12배로 잡아 카드가 많아도 판이 지나치게 넓어지지 않음', () => {
    const node = { ...project('P0', 'C1'), name: 'SK텔레콤 네트워크 운용 지원' }
    expect(drawnWidth(node, true)).toBeCloseTo(labelWidth(node) * 1.12)
    expect(drawnWidth(node, false)).toBeCloseTo(labelWidth(node) * 1.45)
  })
})

describe('layoutLayers 도메인 · 고객사 통합 층', () => {
  it('도메인과 고객사는 같은 층(org)에 겹치지 않게 놓이고, 그 도메인 고객사 가까이에 모임', () => {
    const domain: GraphNode = { id: 'D1', name: 'D1', kind: 'domain', attrs: {} }
    const c1: GraphNode = {
      id: 'C1',
      name: 'C1',
      kind: 'client',
      attrs: { displayName: null, abbr: null, domain: ref('D1') },
    }
    const { positions } = layoutLayers(
      [domain, c1, client('C2'), project('P1', 'C1'), project('P2', 'C2')],
      [],
    )
    const d = positions.get('D1')!
    const c1Pos = positions.get('C1')!
    expect(d.y).toBe(LAYER_Y.org)
    expect(c1Pos.y).toBe(LAYER_Y.org)
    expect(dist(d, c1Pos)).toBeLessThan(dist(d, positions.get('C2')!))
    // 같은 층에서 도메인 · 고객사 카드가 겹치지 않음
    const minX = (labelWidth(domain) + labelWidth(c1)) / 2
    expect(Math.abs(d.x - c1Pos.x) >= minX - 1e-6 || Math.abs(d.z - c1Pos.z) >= 62 - 1e-6).toBe(
      true,
    )
  })

  it('같은 층 고객사와 이어진 도메인은 그 고객사 줄 왼쪽 옆에 같은 앞뒤 자리로 나란히 놓음', () => {
    const domain: GraphNode = { id: 'D1', name: '통신', kind: 'domain', attrs: {} }
    const c1: GraphNode = {
      id: 'C1',
      name: 'SK텔레콤',
      kind: 'client',
      attrs: { displayName: null, abbr: null, domain: ref('D1') },
    }
    const { positions } = layoutLayers([domain, c1, project('P1', 'C1')], [])
    const d = positions.get('D1')!
    const c = positions.get('C1')!
    // 앞뒤로 겹쳐 가려지지 않게 같은 줄
    expect(d.z).toBeCloseTo(c.z)
    // 고객사 왼쪽에, 카드끼리 겹치지 않게
    expect(d.x).toBeLessThan(c.x)
    expect(c.x - d.x).toBeGreaterThanOrEqual((labelWidth(domain) + labelWidth(c1)) / 2)
  })

  it('같은 프로젝트의 두 인물이 서로 다른 기술을 보유하면 각 기술은 보유한 인물 아래에 놓음', () => {
    const { positions } = layoutLayers(
      [project('P1', null), person('A'), person('B'), skill('Python'), skill('Docker')],
      [
        participated('A', 'P1'),
        participated('B', 'P1'),
        hasSkill('A', 'Python'),
        hasSkill('B', 'Docker'),
      ],
    )
    const a = positions.get('A')!
    const b = positions.get('B')!
    const py = positions.get('Python')!
    const dk = positions.get('Docker')!
    expect(dist(py, a)).toBeLessThan(dist(py, b))
    expect(dist(dk, b)).toBeLessThan(dist(dk, a))
  })

  it('여러 고객사에 프로젝트가 40개 몰려도 사업 · 프로젝트 층 카드가 겹치지 않음', () => {
    const clients = ['C1', 'C2', 'C3'].map((id) => client(id))
    const projects = Array.from({ length: 40 }, (_, i) => {
      const node = project(`차세대 빌링 ${i + 1}차 코어 구축`, `C${(i % 3) + 1}`)
      return { ...node, id: `P${i}` }
    })
    const { positions } = layoutLayers([...clients, ...projects], [])
    for (let i = 0; i < projects.length; i++) {
      for (let j = i + 1; j < projects.length; j++) {
        const a = positions.get(projects[i]!.id)!
        const b = positions.get(projects[j]!.id)!
        const minX = (labelWidth(projects[i]!) + labelWidth(projects[j]!)) / 2 + 14
        const apart = Math.abs(a.x - b.x) >= minX - 1e-6 || Math.abs(a.z - b.z) >= 56 - 1e-6
        expect(apart).toBe(true)
      }
    }
  })
})

describe('labelWidth', () => {
  it('기술 이름표는 이름이 길어도 잘리지 않게 상한 없이, 다른 종류는 176에서 멈춤', () => {
    const name = 'Amazon Elastic Kubernetes Service'
    const skill: GraphNode = { id: 'S', name, kind: 'skill', attrs: { category: null } }
    const domain: GraphNode = { id: 'D', name, kind: 'domain', attrs: {} }
    expect(labelWidth(skill)).toBeGreaterThan(176)
    expect(labelWidth(domain)).toBe(176)
  })
})
