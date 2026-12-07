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
    expect(back.expansions.get('S1')).toEqual(['S3'])
  })

  it('펼친 게 없으면 그대로', () => {
    const collapsed = explorerReducer(expanded, { type: 'collapse', id: 'S2', filter })
    expect(collapsed).toBe(expanded)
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
})
