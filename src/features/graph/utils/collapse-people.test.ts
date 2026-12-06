import { describe, expect, it } from 'vitest'

import type { GraphEdge, GraphNode } from '../types'
import {
  collapsePeople,
  isPersonClusterId,
  personClusterHubId,
  personClusterId,
} from './collapse-people'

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
      resultIds: new Set(['P-1', 'P-2', 'P-3', 'P-BRIDGE']),
      enabled: true,
    })

    const cid = personClusterId('PRJ-1')
    expect(isPersonClusterId(cid)).toBe(true)
    expect(personClusterHubId(cid)).toBe('PRJ-1')
    expect(result.canCluster).toBe(true)
    expect(result.clusters.get(cid)?.count).toBe(3)
    expect(result.bridgeIds.has('P-BRIDGE')).toBe(true)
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
      resultIds: new Set(['P-1', 'P-2', 'P-3']),
      enabled: true,
    })

    expect(result.clusters.size).toBe(0)
    expect(result.nodes.filter((n) => n.kind === 'person')).toHaveLength(3)
  })
})
