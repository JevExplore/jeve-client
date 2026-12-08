import { describe, expect, it } from 'vitest'

import { emptyGraphFilter } from '../utils/graph-filter'
import { explorerReducer, initialExplorerState } from './explorer-reducer'

const baseGraph = {
  nodes: [
    {
      id: 'PRJ-1',
      kind: 'project' as const,
      name: 'A은행 차세대',
      attrs: {
        start: '2024-01',
        end: '2025-12',
        client: null,
        domain: null,
        program: null,
        phase: null,
        headcount: 4,
      },
    },
  ],
  edges: [],
}

describe('explorerReducer selectedCluster', () => {
  it('묶음 클릭 시 구성원 정보를 저장하고, 허브 재클릭이나 해제 시 비우며 뒤로 가기로 복원한다', () => {
    const initial = initialExplorerState(baseGraph)
    const cluster = {
      hubId: 'PRJ-1',
      hubName: 'A은행 차세대',
      memberIds: ['P-1', 'P-2', 'P-3'],
    }

    const opened = explorerReducer(initial, {
      type: 'openCluster',
      cluster,
      filter: emptyGraphFilter(),
    })
    expect(opened.selectedId).toBe('PRJ-1')
    expect(opened.selectedCluster).toEqual(cluster)
    expect(opened.openClusters.has('PRJ-1')).toBe(true)

    // 묶음 직후 같은 프로젝트 카드를 누르면 묶음 범위를 풀고 프로젝트 전체를 선택함
    const pickedHub = explorerReducer(opened, {
      type: 'pick',
      id: 'PRJ-1',
      repeated: true,
      filter: emptyGraphFilter(),
    })
    expect(pickedHub.selectedId).toBe('PRJ-1')
    expect(pickedHub.selectedCluster).toBeNull()

    // 뒤로 가기 시 직전의 묶음 선택 상태가 복원됨
    const backToCluster = explorerReducer(pickedHub, { type: 'back' })
    expect(backToCluster.selectedCluster).toEqual(cluster)

    // 전체 보기(선택 해제) 시 묶음 선택 상태가 비워짐
    const cleared = explorerReducer(backToCluster, { type: 'select', id: null })
    expect(cleared.selectedId).toBeNull()
    expect(cleared.selectedCluster).toBeNull()
  })
})

const skill = (id: string) => ({
  id,
  kind: 'skill' as const,
  name: id,
  attrs: { category: null },
})
const neighbors = (...ids: string[]) => ({
  nodes: ids.map(skill),
  edges: [],
  total: ids.length,
  truncated: false,
})

describe('explorerReducer collapse', () => {
  const filter = emptyGraphFilter()
  // PRJ-1 → S1 · S2, S1 → S3 순서로 펼침
  const expanded = [
    { type: 'pick' as const, id: 'PRJ-1', filter },
    { type: 'expanded' as const, id: 'PRJ-1', neighbors: neighbors('PRJ-1', 'S1', 'S2') },
    { type: 'pick' as const, id: 'S1', filter },
    { type: 'expanded' as const, id: 'S1', neighbors: neighbors('S1', 'S3') },
  ].reduce(explorerReducer, initialExplorerState(baseGraph))

  it('접으면 그 노드에서 펼친 것과 그 아래로 더 펼친 것까지 숨기고, 처음 결과는 남김', () => {
    const collapsed = explorerReducer(expanded, { type: 'collapse', id: 'PRJ-1', filter })
    expect([...collapsed.visible]).toEqual(['PRJ-1'])
    expect(collapsed.selectedId).toBe('PRJ-1')
    expect(collapsed.expansions.size).toBe(0)
    expect(collapsed.last).toEqual({
      type: 'collapsed',
      id: 'PRJ-1',
      removed: expect.arrayContaining(['S1', 'S2', 'S3']),
    })
  })

  it('아래 노드만 접으면 위에서 펼친 건 그대로 두고, 뒤로 가기로 다시 펼친 모습이 됨', () => {
    const collapsed = explorerReducer(expanded, { type: 'collapse', id: 'S1', filter })
    expect([...collapsed.visible].sort()).toEqual(['PRJ-1', 'S1', 'S2'])
    const back = explorerReducer(collapsed, { type: 'back' })
    expect(back.visible.has('S3')).toBe(true)
    expect(back.expansions.get('S1')).toEqual({
      nodeIds: ['S1', 'S3'],
      edgeIds: [],
    })
  })

  it('pick(reveal: false)는 뒤로가기 이력만 쌓고 revealVersion을 중복 증가시키지 않음', () => {
    const initial = initialExplorerState(baseGraph)
    const picked = explorerReducer(initial, {
      type: 'pick',
      id: 'PRJ-1',
      reveal: false,
      filter,
    })
    expect(picked.selectedId).toBe('PRJ-1')
    expect(picked.back).toHaveLength(1)
    expect(picked.revealVersion).toBe(initial.revealVersion)

    const withNew = explorerReducer(picked, {
      type: 'expanded',
      id: 'PRJ-1',
      neighbors: neighbors('PRJ-1', 'S1'),
    })
    expect(withNew.revealVersion).toBe(initial.revealVersion + 1)
  })

  it('늦게 온 이웃 응답(expanded + snapshotFilter)은 지금 선택을 바꾸지 않고 뒤로 가기 이력만 남김', () => {
    const initial = initialExplorerState(baseGraph)
    const selectedOther = explorerReducer(initial, { type: 'select', id: 'S1', clearQuery: true })
    const merged = explorerReducer(selectedOther, {
      type: 'expanded',
      id: 'PRJ-1',
      neighbors: neighbors('PRJ-1', 'S1'),
      snapshotFilter: filter,
    })
    expect(merged.selectedId).toBe('S1')
    expect(merged.back).toHaveLength(1)
    expect(merged.revealVersion).toBe(selectedOther.revealVersion)
  })

  it('캔버스 단순 선택(select + clearQuery)은 펼치기 · 뒤로가기 이력을 쌓지 않음', () => {
    const initial = initialExplorerState(baseGraph)
    const selected = explorerReducer(initial, {
      type: 'select',
      id: 'PRJ-1',
      clearQuery: true,
    })
    expect(selected.selectedId).toBe('PRJ-1')
    expect(selected.expansions.size).toBe(0)
    expect(selected.back).toHaveLength(0)
    expect(selected.revealVersion).toBe(initial.revealVersion)
  })

  it('펼친 게 없으면 그대로', () => {
    const collapsed = explorerReducer(expanded, { type: 'collapse', id: 'S2', filter })
    expect(collapsed).toBe(expanded)
  })

  it('두 노드에서 공통 이웃을 펼친 뒤 한쪽만 접으면 다른 쪽의 공통 이웃과 선은 남김', () => {
    const person = (id: string) => ({
      id,
      kind: 'person' as const,
      name: id,
      attrs: {
        startYm: null,
        hireYm: null,
        careerYears: null,
        projectCount: 1,
        colleagueCount: 0,
        topSkills: [],
      },
    })
    const hasSkill = (source: string, target: string) => ({
      id: `${source}-HAS_SKILL-${target}`,
      type: 'HAS_SKILL' as const,
      source,
      target,
      attrs: { proficiency: null, projectCount: null, declared: null },
    })

    const initial = initialExplorerState({
      nodes: [person('A'), person('B')],
      edges: [],
    })
    const afterA = explorerReducer(explorerReducer(initial, { type: 'pick', id: 'A', filter }), {
      type: 'expanded',
      id: 'A',
      neighbors: {
        nodes: [person('A'), skill('S')],
        edges: [hasSkill('A', 'S')],
        total: 1,
        truncated: false,
      },
    })
    const afterB = explorerReducer(explorerReducer(afterA, { type: 'pick', id: 'B', filter }), {
      type: 'expanded',
      id: 'B',
      neighbors: {
        nodes: [person('B'), skill('S')],
        edges: [hasSkill('B', 'S')],
        total: 1,
        truncated: false,
      },
    })

    const collapsedA = explorerReducer(afterB, { type: 'collapse', id: 'A', filter })
    expect(collapsedA.visible.has('S')).toBe(true)
    expect(collapsedA.visibleEdges.has('B-HAS_SKILL-S')).toBe(true)
    expect(collapsedA.visibleEdges.has('A-HAS_SKILL-S')).toBe(false)

    const collapsedBoth = explorerReducer(collapsedA, { type: 'collapse', id: 'B', filter })
    expect(collapsedBoth.visible.has('S')).toBe(false)
    expect(collapsedBoth.visibleEdges.size).toBe(0)
  })

  it('초기 노드 둘 사이의 같은 선을 양쪽에서 펼친 뒤 차례로 접으면 마지막 접기에서 선을 제거함', () => {
    const person = (id: string) => ({
      id,
      kind: 'person' as const,
      name: id,
      attrs: {
        startYm: null,
        hireYm: null,
        careerYears: null,
        projectCount: 1,
        colleagueCount: 0,
        topSkills: [],
      },
    })
    const edge = {
      id: 'P-HAS_SKILL-S',
      type: 'HAS_SKILL' as const,
      source: 'P',
      target: 'S',
      attrs: { proficiency: null, projectCount: null, declared: null },
    }
    const initial = initialExplorerState({
      nodes: [person('P'), skill('S')],
      edges: [],
    })
    const afterP = explorerReducer(explorerReducer(initial, { type: 'pick', id: 'P', filter }), {
      type: 'expanded',
      id: 'P',
      neighbors: { nodes: [person('P'), skill('S')], edges: [edge], total: 1, truncated: false },
    })
    const afterBoth = explorerReducer(explorerReducer(afterP, { type: 'pick', id: 'S', filter }), {
      type: 'expanded',
      id: 'S',
      neighbors: { nodes: [skill('S'), person('P')], edges: [edge], total: 1, truncated: false },
    })

    // 첫 접기: S의 기록이 남아 선은 유지되지만 P의 펼치기 기록은 비워짐
    const collapsedP = explorerReducer(afterBoth, { type: 'collapse', id: 'P', filter })
    expect(collapsedP).not.toBe(afterBoth)
    expect(collapsedP.expansions.has('P')).toBe(false)
    expect(collapsedP.visibleEdges.has(edge.id)).toBe(true)

    // 두 번째 접기: 마지막으로 S를 접으면 선이 제거됨
    const collapsedBoth = explorerReducer(collapsedP, { type: 'collapse', id: 'S', filter })
    expect(collapsedBoth.expansions.size).toBe(0)
    expect(collapsedBoth.visibleEdges.has(edge.id)).toBe(false)
  })

  it('고른 노드의 이웃 응답으로 새 노드 · 선이 들어오면 revealVersion을 올림', () => {
    const picked = explorerReducer(initialExplorerState(baseGraph), {
      type: 'pick',
      id: 'PRJ-1',
      filter,
    })
    const expandedOnce = explorerReducer(picked, {
      type: 'expanded',
      id: 'PRJ-1',
      neighbors: neighbors('PRJ-1', 'S1'),
    })
    expect(expandedOnce.revealVersion).toBe(picked.revealVersion + 1)

    // 같은 응답이 다시 오면 바뀐 게 없으므로 revealVersion 유지
    const expandedSame = explorerReducer(expandedOnce, {
      type: 'expanded',
      id: 'PRJ-1',
      neighbors: neighbors('PRJ-1', 'S1'),
    })
    expect(expandedSame.revealVersion).toBe(expandedOnce.revealVersion)
  })
})

describe('explorerReducer collapse — 사업 · 사람 묶음', () => {
  const filter = emptyGraphFilter()
  const program = {
    id: 'B-1',
    kind: 'program' as const,
    name: '차세대 빌링 고도화',
    attrs: { type: null, client: null, phaseCount: 3, start: null, end: null },
  }

  it('연 사업을 접으면 단계 프로젝트를 다시 사업 하나로 묶음', () => {
    const picked = explorerReducer(
      initialExplorerState({ nodes: [...baseGraph.nodes, program], edges: [] }),
      { type: 'pick', id: 'B-1', filter },
    )
    expect(picked.opened.has('B-1')).toBe(true)
    const collapsed = explorerReducer(picked, { type: 'collapse', id: 'B-1', filter })
    expect(collapsed.opened.has('B-1')).toBe(false)
    expect(collapsed.selectedId).toBe('B-1')
  })

  it('연 사람 묶음을 접으면 다시 +N으로', () => {
    const opened = explorerReducer(initialExplorerState(baseGraph), {
      type: 'openCluster',
      cluster: { hubId: 'PRJ-1', hubName: 'A은행 차세대', memberIds: ['P-1'] },
      filter,
    })
    const collapsed = explorerReducer(opened, { type: 'collapse', id: 'PRJ-1', filter })
    expect(collapsed.openClusters.has('PRJ-1')).toBe(false)
  })

  it('묶음을 연 채 후속 질문을 한 뒤 접더라도 질문 기록을 복원하면 열었던 묶음이 돌아옴', () => {
    const opened = explorerReducer(initialExplorerState(baseGraph), {
      type: 'openCluster',
      cluster: { hubId: 'PRJ-1', hubName: 'A은행 차세대', memberIds: ['P-1'] },
      filter,
    })
    const queried = explorerReducer(opened, {
      type: 'queried',
      result: {
        question: 'PM은 누구야',
        scope: 'result',
        notes: [],
        items: [],
        graph: { nodes: [], edges: [] },
      },
      askedAt: new Date('2026-12-07T00:00:00Z'),
      filter,
    })
    const collapsed = explorerReducer(queried, { type: 'collapse', id: 'PRJ-1', filter })
    expect(collapsed.openClusters.has('PRJ-1')).toBe(false)

    const restored = explorerReducer(collapsed, { type: 'restore', turn: 1, filter })
    expect(restored.openClusters.has('PRJ-1')).toBe(true)
  })
})
