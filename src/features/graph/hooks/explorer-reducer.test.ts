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
