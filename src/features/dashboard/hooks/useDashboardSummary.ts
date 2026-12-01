import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import type { DashboardSummary } from '@/api/dashboard'
import { dashboardQueries } from '@/api/query-keys'
import { useQuerySession } from '@/common/hooks/useQuerySession'

import type {
  DailyApproval,
  NormalizationProgress,
  PendingByType,
  RepeatedUnmatched,
  UnmatchedAction,
} from '../types'

const KOREAN_WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const

const EMPTY_PROGRESS: NormalizationProgress = {
  total: 0,
  autoConfirmed: 0,
  reviewed: 0,
  pending: 0,
}

const EMPTY_PENDING: PendingByType[] = [
  {
    type: 'project',
    label: '고객사·프로젝트',
    count: 0,
    confidence: { high: 0, medium: 0, low: 0 },
    oldestDays: 0,
  },
  {
    type: 'role',
    label: '역할',
    count: 0,
    confidence: { high: 0, medium: 0, low: 0 },
    oldestDays: 0,
  },
  {
    type: 'tech',
    label: '기술',
    count: 0,
    confidence: { high: 0, medium: 0, low: 0 },
    oldestDays: 0,
  },
]

function weekdayLabel(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!match) return isoDate
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return KOREAN_WEEKDAYS[date.getUTCDay()] ?? isoDate
}

function branchMeta(branch: string): {
  typeLabel: string
  hint: string
  action: UnmatchedAction
} {
  if (branch === 'role') {
    return { typeLabel: '역할', hint: '검토 대기에서 역할 확인 필요', action: 'assign-role' }
  }
  if (branch === 'tech') {
    return { typeLabel: '기술', hint: '별칭 사전에 추가 검토', action: 'add-to-dictionary' }
  }
  return {
    typeLabel: '고객사',
    hint: '문맥 · 고객사 구분 필요',
    action: 'check-context',
  }
}

function mapSummary(summary: DashboardSummary) {
  const progress: NormalizationProgress = {
    total: summary.rows.total,
    autoConfirmed: summary.rows.auto,
    reviewed: summary.rows.reviewed,
    pending: summary.rows.pending,
  }

  const oldest = summary.oldestWaitingDays ?? 0
  const bands = summary.confidenceBands
  const pendingTotal =
    summary.pendingByBranch.clientProject +
    summary.pendingByBranch.role +
    summary.pendingByBranch.tech

  const scaleBands = (count: number) => {
    if (count === 0 || pendingTotal === 0) return { high: 0, medium: 0, low: 0 }
    const ratio = count / pendingTotal
    return {
      high: Math.round(bands.high * ratio),
      medium: Math.round(bands.medium * ratio),
      low: Math.round(bands.low * ratio),
    }
  }

  const pendingByType: PendingByType[] = [
    {
      type: 'project',
      label: '고객사·프로젝트',
      count: summary.pendingByBranch.clientProject,
      confidence: scaleBands(summary.pendingByBranch.clientProject),
      oldestDays: summary.pendingByBranch.clientProject > 0 ? oldest : 0,
    },
    {
      type: 'role',
      label: '역할',
      count: summary.pendingByBranch.role,
      confidence: scaleBands(summary.pendingByBranch.role),
      oldestDays: summary.pendingByBranch.role > 0 ? oldest : 0,
    },
    {
      type: 'tech',
      label: '기술',
      count: summary.pendingByBranch.tech,
      confidence: scaleBands(summary.pendingByBranch.tech),
      oldestDays: summary.pendingByBranch.tech > 0 ? oldest : 0,
    },
  ]

  const dailyApprovals: DailyApproval[] = summary.dailyApprovals.map((d, index, list) => ({
    dayLabel: weekdayLabel(d.date),
    count: d.approved,
    isToday: index === list.length - 1,
  }))

  const repeatedUnmatched: RepeatedUnmatched[] = summary.repeatedNotations.map((item) => {
    const meta = branchMeta(item.branch)
    return {
      alias: item.text,
      typeLabel: meta.typeLabel,
      count: item.count,
      hint: meta.hint,
      action: meta.action,
    }
  })

  return { progress, pendingByType, dailyApprovals, repeatedUnmatched }
}

/** 관리자 홈 요약 — GET /api/v1/admin/dashboard/summary 연동 */
export function useDashboardSummary(top = 10) {
  const session = useQuerySession()
  const query = useQuery(dashboardQueries.summary(session, top))

  const mapped = useMemo(() => {
    if (!query.data) {
      return {
        progress: EMPTY_PROGRESS,
        pendingByType: EMPTY_PENDING,
        dailyApprovals: [] as DailyApproval[],
        repeatedUnmatched: [] as RepeatedUnmatched[],
      }
    }
    return mapSummary(query.data)
  }, [query.data])

  return {
    ...mapped,
    isPending: query.isPending,
    isError: query.isError,
    isDenied: query.data === null,
    isRetrying: query.isFetching,
    retry: () => void query.refetch({ cancelRefetch: false }),
  }
}
