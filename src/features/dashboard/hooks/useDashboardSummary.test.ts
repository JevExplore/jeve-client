import { describe, expect, it } from 'vitest'

import type { DashboardSummary } from '@/api/dashboard'

import { mapSummary } from './useDashboardSummary'

const BAND = { high: 0, medium: 0, low: 0 }

const summary = (overrides: Partial<DashboardSummary>): DashboardSummary => ({
  rows: { total: 3389, inProgress: 0, auto: 2871, reviewed: 466, pending: 52 },
  pendingByBranch: { clientProject: 13, role: 15, tech: 27 },
  confidenceBands: BAND,
  oldestWaitingDays: null,
  dailyApprovals: [],
  repeatedNotations: [],
  ...overrides,
})

describe('mapSummary 진행률', () => {
  it('대기는 행 수와 카드 수를 따로 담는다 (한 행에 카드가 여러 갈래로 뜰 수 있음)', () => {
    const { progress } = mapSummary(summary({}))
    expect(progress.pending).toBe(52)
    expect(progress.pendingCards).toBe(55)
  })

  it('카드 수는 유형별 대기와 같은 합이다', () => {
    const { progress, pendingByType } = mapSummary(summary({}))
    expect(progress.pendingCards).toBe(pendingByType.reduce((sum, type) => sum + type.count, 0))
  })

  it('대기가 없으면 둘 다 0이다', () => {
    const { progress } = mapSummary(
      summary({
        rows: { total: 10, inProgress: 0, auto: 10, reviewed: 0, pending: 0 },
        pendingByBranch: { clientProject: 0, role: 0, tech: 0 },
      }),
    )
    expect([progress.pending, progress.pendingCards]).toEqual([0, 0])
  })
})

describe('mapSummary 칸 단위 진행률', () => {
  const withCells = summary({
    cells: { total: 10167, inProgress: 0, auto: 9700, reviewed: 412, pending: 55, held: 0 },
  })

  it('cells가 있으면 칸 단위로 담고 대기가 검토 대기(유형별 대기 합)와 같다', () => {
    const { progress, pendingByType } = mapSummary(withCells)
    expect(progress.unit).toBe('cell')
    expect(progress.total).toBe(10167)
    expect(progress.pending).toBe(55)
    expect(progress.pending).toBe(pendingByType.reduce((sum, type) => sum + type.count, 0))
  })

  it('cells가 없으면(옛 jev) 행 단위와 대기 카드 수로 돌아간다', () => {
    const { progress } = mapSummary(summary({}))
    expect(progress.unit).toBe('row')
    expect([progress.pending, progress.pendingCards]).toEqual([52, 55])
  })

  it('수정 요청 건수를 따로 담고 대기에는 넣지 않는다 (검토 대기 목록에는 열린 카드만 나옴)', () => {
    const { progress } = mapSummary(
      summary({
        cells: { total: 10167, inProgress: 0, auto: 9698, reviewed: 412, pending: 55, held: 2 },
      }),
    )
    expect([progress.pending, progress.held]).toEqual([55, 2])
    // 확정(자동 + 검토 완료)과 대기, 수정 요청을 더하면 전체 (막대 칸이 전체를 채움)
    expect(
      progress.autoConfirmed + progress.reviewed + progress.pending + (progress.held ?? 0),
    ).toBe(progress.total)
  })
})
