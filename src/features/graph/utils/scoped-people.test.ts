import { describe, expect, it } from 'vitest'

import type { GraphEdge, GraphNode } from '../types'
import { collectScopedPeople } from './scoped-people'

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
    headcount: 5,
  },
})

const makeParticipated = (
  id: string,
  personId: string,
  targetId: string,
  roleName = '백엔드',
): GraphEdge => ({
  id,
  source: personId,
  target: targetId,
  type: 'PARTICIPATED_IN',
  attrs: {
    roles: [{ id: 'R1', name: roleName }],
    techs: [],
    start: '2024-01',
    end: '2025-01',
    periods: [],
    days: 365,
    durationMonths: 12,
    planned: false,
  },
})

describe('collectScopedPeople', () => {
  it('도메인 선택 시 고객사 · 사업 · 단계 프로젝트를 거쳐 참여한 인물을 모두 포함한다', () => {
    const domain: GraphNode = { id: 'D-1', kind: 'domain', name: '금융', attrs: {} }
    const client: GraphNode = {
      id: 'C-1',
      kind: 'client',
      name: 'A은행',
      attrs: { displayName: 'A은행', abbr: 'A은행', domain: { id: 'D-1', name: '금융' } },
    }
    const program: GraphNode = {
      id: 'PRG-1',
      kind: 'program',
      name: '차세대 사업',
      attrs: { type: '단계형', client: null, phaseCount: 1, start: '2024-01', end: '2025-12' },
    }
    const phaseProject = makeProject('PRJ-1', '차세대 1차')
    const directProject = makeProject('PRJ-2', '모바일 뱅킹')
    const p1 = makePerson('P-1', '김민수')
    const p2 = makePerson('P-2', '이서연')

    const nodes = [domain, client, program, phaseProject, directProject, p1, p2]
    const edges: GraphEdge[] = [
      { id: 'E-ID', source: 'C-1', target: 'D-1', type: 'IN_DOMAIN', attrs: {} },
      { id: 'E-FC1', source: 'PRG-1', target: 'C-1', type: 'FOR_CLIENT', attrs: {} },
      { id: 'E-FC2', source: 'PRJ-2', target: 'C-1', type: 'FOR_CLIENT', attrs: {} },
      { id: 'E-IP', source: 'PRJ-1', target: 'PRG-1', type: 'IN_PROGRAM', attrs: { phase: 1 } },
      makeParticipated('E-P1', 'P-1', 'PRJ-1'),
      makeParticipated('E-P2', 'P-2', 'PRJ-2'),
    ]

    expect([...collectScopedPeople(domain, nodes, edges).keys()].sort()).toEqual(['P-1', 'P-2'])
    expect([...collectScopedPeople(program, nodes, edges).keys()]).toEqual(['P-1'])
  })

  it('고객사 선택 시 입사 전 참여자는 포함하되 WORKED_WITH로 이어진 무관한 동료는 제외한다', () => {
    const client: GraphNode = {
      id: 'C-1',
      kind: 'client',
      name: 'A은행',
      attrs: { displayName: 'A은행', abbr: 'A은행', domain: null },
    }
    const preHire = makePerson('P-PRE', '홍길동')
    const unrelated = makePerson('P-OTHER', '박지훈')

    const nodes = [client, preHire, unrelated]
    const edges: GraphEdge[] = [
      {
        id: 'E-PRE',
        source: 'P-PRE',
        target: 'C-1',
        type: 'PRE_HIRE_SERVED',
        attrs: {
          roles: [{ id: 'R1', name: 'PM' }],
          techs: [],
          periods: [{ start: '2020-01', end: '2021-01' }],
          days: 365,
          domain: null,
        },
      },
      {
        id: 'E-WW',
        source: 'P-PRE',
        target: 'P-OTHER',
        type: 'WORKED_WITH',
        attrs: { sharedProjectCount: 1, sharedProjects: [], overlapDays: 180 },
      },
    ]

    expect([...collectScopedPeople(client, nodes, edges).keys()]).toEqual(['P-PRE'])
  })

  it('고객사 선택 시 같은 사업이라도 다른 고객사에 걸린 단계 참여자는 빼고, 고객사를 모르는 단계는 포함한다', () => {
    const clientA: GraphNode = {
      id: 'C-A',
      kind: 'client',
      name: 'A은행',
      attrs: { displayName: 'A은행', abbr: 'A은행', domain: null },
    }
    const program: GraphNode = {
      id: 'PRG-1',
      kind: 'program',
      name: '차세대 사업',
      attrs: { type: '단계형', client: null, phaseCount: 3, start: '2024-01', end: '2025-12' },
    }
    const nodes = [
      clientA,
      program,
      makeProject('PRJ-1', '차세대 1차'),
      makeProject('PRJ-2', '차세대 2차'),
      makeProject('PRJ-3', '차세대 3차'),
      makePerson('P-1', '김민수'),
      makePerson('P-2', '이서연'),
      makePerson('P-3', '박지훈'),
    ]
    const edges: GraphEdge[] = [
      { id: 'E-FC0', source: 'PRG-1', target: 'C-A', type: 'FOR_CLIENT', attrs: {} },
      { id: 'E-FC1', source: 'PRJ-1', target: 'C-A', type: 'FOR_CLIENT', attrs: {} },
      { id: 'E-FC2', source: 'PRJ-2', target: 'C-B', type: 'FOR_CLIENT', attrs: {} },
      { id: 'E-IP1', source: 'PRJ-1', target: 'PRG-1', type: 'IN_PROGRAM', attrs: { phase: 1 } },
      { id: 'E-IP2', source: 'PRJ-2', target: 'PRG-1', type: 'IN_PROGRAM', attrs: { phase: 2 } },
      { id: 'E-IP3', source: 'PRJ-3', target: 'PRG-1', type: 'IN_PROGRAM', attrs: { phase: 3 } },
      makeParticipated('E-P1', 'P-1', 'PRJ-1'),
      makeParticipated('E-P2', 'P-2', 'PRJ-2'),
      makeParticipated('E-P3', 'P-3', 'PRJ-3'),
    ]

    expect([...collectScopedPeople(clientA, nodes, edges).keys()].sort()).toEqual(['P-1', 'P-3'])
    expect([...collectScopedPeople(program, nodes, edges).keys()].sort()).toEqual([
      'P-1',
      'P-2',
      'P-3',
    ])
  })

  it('고객사 선택 시 해당 고객사 소속 연결선에서 맡은 역할만 집계하고 다른 고객사 역할은 섞지 않는다', () => {
    const clientA: GraphNode = {
      id: 'C-A',
      kind: 'client',
      name: 'A은행',
      attrs: { displayName: 'A은행', abbr: 'A은행', domain: null },
    }
    const clientB: GraphNode = {
      id: 'C-B',
      kind: 'client',
      name: 'B카드',
      attrs: { displayName: 'B카드', abbr: 'B카드', domain: null },
    }
    const nodes = [
      clientA,
      clientB,
      makeProject('PRJ-A', 'A 프로젝트'),
      makeProject('PRJ-B', 'B 프로젝트'),
      makePerson('P-1', '김민수'),
    ]
    const edges: GraphEdge[] = [
      { id: 'E-FCA', source: 'PRJ-A', target: 'C-A', type: 'FOR_CLIENT', attrs: {} },
      { id: 'E-FCB', source: 'PRJ-B', target: 'C-B', type: 'FOR_CLIENT', attrs: {} },
      makeParticipated('E-PA', 'P-1', 'PRJ-A', '개발'),
      makeParticipated('E-PB', 'P-1', 'PRJ-B', 'PM'),
    ]

    const rolesA = collectScopedPeople(clientA, nodes, edges)
    expect([...(rolesA.get('P-1') ?? [])]).toEqual(['개발'])
    const rolesB = collectScopedPeople(clientB, nodes, edges)
    expect([...(rolesB.get('P-1') ?? [])]).toEqual(['PM'])
  })
})
