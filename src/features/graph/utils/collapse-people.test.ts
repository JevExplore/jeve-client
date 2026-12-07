import { describe, expect, it } from 'vitest'

import type { GraphEdge, GraphNode } from '../types'
import { collapsePeople, personClusterId } from './collapse-people'

const makePerson = (id: string, name: string): GraphNode => ({
  id,
  kind: 'person',
  name,
  attrs: {
    startYm: '2018-01',
    hireYm: '2020-03',
    careerYears: 8,
    projectCount: 2,
    colleagueCount: 4,
    topSkills: [],
  },
})

const makeProject = (id: string, name: string): GraphNode => ({
  id,
  kind: 'project',
  name,
  attrs: {
    start: '2024-01',
    end: '2025-12',
    client: null,
    domain: null,
    program: null,
    phase: null,
    headcount: 10,
  },
})

const makeParticipated = (id: string, personId: string, projectId: string): GraphEdge => ({
  id,
  source: personId,
  target: projectId,
  type: 'PARTICIPATED_IN',
  attrs: {
    roles: [{ id: 'R1', name: '백엔드' }],
    techs: [],
    start: '2024-01',
    end: '2025-01',
    periods: [],
    days: 365,
    durationMonths: 12,
    planned: false,
  },
})

describe('collapsePeople', () => {
  it('단일 프로젝트에 3명 이상 묶인 사람은 클러스터로 합치고 다중 프로젝트 참여자는 바깥에 남긴다', () => {
    const nodes: GraphNode[] = [
      makeProject('PRJ-1', 'A은행 차세대'),
      makeProject('PRJ-2', 'B카드 결제'),
      makePerson('P-1', '김민수'),
      makePerson('P-2', '이서연'),
      makePerson('P-3', '박지훈'),
      makePerson('P-BRIDGE', '홍길동'),
    ]
    const edges: GraphEdge[] = [
      makeParticipated('E-1', 'P-1', 'PRJ-1'),
      makeParticipated('E-2', 'P-2', 'PRJ-1'),
      makeParticipated('E-3', 'P-3', 'PRJ-1'),
      makeParticipated('E-B1', 'P-BRIDGE', 'PRJ-1'),
      makeParticipated('E-B2', 'P-BRIDGE', 'PRJ-2'),
    ]

    const result = collapsePeople(nodes, edges, {
      openClusters: new Set(),
      evidence: new Set(['E-1', 'E-2', 'E-3', 'E-B1']),
      enabled: true,
    })

    const cid = personClusterId('PRJ-1')
    expect(result.canCluster).toBe(true)
    expect(result.clusters.get(cid)?.count).toBe(3)
    expect(result.nodes.some((n) => n.id === cid)).toBe(true)
    expect(result.nodes.some((n) => n.id === 'P-BRIDGE')).toBe(true)
    expect(result.nodes.some((n) => n.id === 'P-1')).toBe(false)
    expect(result.hubOfPerson.get('P-2')).toBe('PRJ-1')

    const remapped = result.remap({ nodes: new Set(['P-1']), edges: new Set(['E-1']) })
    expect(remapped.nodes.has(cid)).toBe(true)
    expect(remapped.edges.size).toBe(1)
  })

  it('열어 둔 허브의 사람은 묶지 않고 그대로 펼친다', () => {
    const nodes: GraphNode[] = [
      makeProject('PRJ-1', 'A은행 차세대'),
      makePerson('P-1', '김민수'),
      makePerson('P-2', '이서연'),
      makePerson('P-3', '박지훈'),
    ]
    const edges: GraphEdge[] = [
      makeParticipated('E-1', 'P-1', 'PRJ-1'),
      makeParticipated('E-2', 'P-2', 'PRJ-1'),
      makeParticipated('E-3', 'P-3', 'PRJ-1'),
    ]

    const result = collapsePeople(nodes, edges, {
      openClusters: new Set(['PRJ-1']),
      evidence: new Set(),
      enabled: true,
    })

    expect(result.clusters.size).toBe(0)
    expect(result.nodes.filter((n) => n.kind === 'person')).toHaveLength(3)
  })

  it('현재 선택된 사람이 속한 그룹은 묶지 않고 그대로 펼쳐 둔다', () => {
    const nodes: GraphNode[] = [
      makeProject('PRJ-1', 'A은행 차세대'),
      makeProject('PRJ-2', 'B카드 결제'),
      makePerson('P-1', '김민수'),
      makePerson('P-2', '이서연'),
      makePerson('P-3', '박지훈'),
      makePerson('P-4', '최하은'),
      makePerson('P-5', '정준석'),
      makePerson('P-6', '강세현'),
    ]
    const edges: GraphEdge[] = [
      makeParticipated('E-1', 'P-1', 'PRJ-1'),
      makeParticipated('E-2', 'P-2', 'PRJ-1'),
      makeParticipated('E-3', 'P-3', 'PRJ-1'),
      makeParticipated('E-4', 'P-4', 'PRJ-2'),
      makeParticipated('E-5', 'P-5', 'PRJ-2'),
      makeParticipated('E-6', 'P-6', 'PRJ-2'),
    ]

    const result = collapsePeople(nodes, edges, {
      openClusters: new Set(),
      evidence: new Set(),
      enabled: true,
      selectedPersonId: 'P-1',
    })

    expect(result.clusters.has(personClusterId('PRJ-1'))).toBe(false)
    expect(result.nodes.some((n) => n.id === 'P-1')).toBe(true)
    expect(result.clusters.get(personClusterId('PRJ-2'))?.count).toBe(3)
  })

  it('단계 접기 전 복수 프로젝트 참여자(keepSeparate)는 사업 하나로 접혀도 묶음에 넣지 않는다', () => {
    const nodes: GraphNode[] = [
      {
        id: 'PRG-1',
        kind: 'program',
        name: 'A은행 차세대 사업',
        attrs: { type: '단계형', client: null, phaseCount: 2, start: '2024-01', end: '2025-12' },
      },
      makePerson('P-1', '김민수'),
      makePerson('P-2', '이서연'),
      makePerson('P-3', '박지훈'),
      makePerson('P-MULTI', '홍길동'),
    ]
    const edges: GraphEdge[] = [
      makeParticipated('E-1', 'P-1', 'PRG-1'),
      makeParticipated('E-2', 'P-2', 'PRG-1'),
      makeParticipated('E-3', 'P-3', 'PRG-1'),
      makeParticipated('E-4', 'P-MULTI', 'PRG-1'),
    ]

    const result = collapsePeople(nodes, edges, {
      openClusters: new Set(),
      evidence: new Set(),
      enabled: true,
      keepSeparate: new Set(['P-MULTI']),
    })

    const cid = personClusterId('PRG-1')
    expect(result.clusters.get(cid)?.count).toBe(3)
    expect(result.nodes.some((n) => n.id === 'P-MULTI')).toBe(true)
  })

  it('두 묶음 사이 협업 선은 양쪽 끝 사람을 모두 센다', () => {
    const workedWith = (id: string, source: string, target: string): GraphEdge => ({
      id,
      source,
      target,
      type: 'WORKED_WITH',
      attrs: { sharedProjectCount: 1, sharedProjects: [], overlapDays: 180 },
    })
    const nodes: GraphNode[] = [
      makeProject('PRJ-A', 'A은행 차세대'),
      makeProject('PRJ-B', 'B카드 결제'),
      ...['A1', 'A2', 'A3', 'B1', 'B2', 'B3'].map((id) => makePerson(`P-${id}`, id)),
    ]
    const edges: GraphEdge[] = [
      ...['A1', 'A2', 'A3'].map((id) => makeParticipated(`E-${id}`, `P-${id}`, 'PRJ-A')),
      ...['B1', 'B2', 'B3'].map((id) => makeParticipated(`E-${id}`, `P-${id}`, 'PRJ-B')),
      workedWith('W-1', 'P-A1', 'P-B1'),
      workedWith('W-2', 'P-A1', 'P-B2'),
    ]

    const result = collapsePeople(nodes, edges, {
      openClusters: new Set(),
      evidence: new Set(),
      enabled: true,
    })

    const bundled = result.edges.find((edge) => edge.type === 'WORKED_WITH')
    expect(bundled).toBeDefined()
    expect(result.labels.get(bundled!.id)).toBe('협업 · 3명')
  })
})
