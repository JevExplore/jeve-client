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
