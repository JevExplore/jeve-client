import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import type { DashboardSummary } from '@/api/dashboard'
import { dashboardQueries } from '@/api/query-keys'
import { useQuerySession } from '@/common/hooks/useQuerySession'

import type {
  DailyApproval,
  NormalizationProgress,
  PendingByType,
  PendingOverview,
  RepeatedUnmatched,
  UnmatchedAction,
} from '../types'

const KOREAN_WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const

const EMPTY_PROGRESS: NormalizationProgress = {
  total: 0,
  autoConfirmed: 0,
  reviewed: 0,
  pending: 0,
  inProgress: 0,
}

const EMPTY_PENDING: PendingByType[] = [
  { type: 'project', label: '고객사·프로젝트', count: 0 },
  { type: 'role', label: '역할', count: 0 },
  { type: 'tech', label: '기술', count: 0 },
]

const EMPTY_OVERVIEW: PendingOverview = {
  confidence: { high: 0, medium: 0, low: 0 },
  oldestDays: null,
}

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

export function mapSummary(summary: DashboardSummary) {
  const { cells } = summary
  // 칸 단위(cells)가 있으면 그걸로: 대기가 검토 대기 목록·유형별 대기와 같은 숫자. 없으면(옛 jev) 행 단위 + 대기 카드 수
  const progress: NormalizationProgress = cells
    ? {
        unit: 'cell',
        total: cells.total,
        autoConfirmed: cells.auto,
        reviewed: cells.reviewed,
        pending: cells.pending,
        inProgress: cells.inProgress,
      }
    : {
        unit: 'row',
        total: summary.rows.total,
        autoConfirmed: summary.rows.auto,
        reviewed: summary.rows.reviewed,
        pending: summary.rows.pending,
        inProgress: summary.rows.inProgress,
        pendingCards:
          summary.pendingByBranch.clientProject +
          summary.pendingByBranch.role +
          summary.pendingByBranch.tech,
      }

  const hasPerBranchStats = Boolean(summary.confidenceByBranch && summary.oldestWaitingDaysByBranch)

  const pendingByType: PendingByType[] = [
    {
      type: 'project',
      label: '고객사·프로젝트',
      count: summary.pendingByBranch.clientProject,
      ...(hasPerBranchStats && {
        confidence: summary.confidenceByBranch!.clientProject,
        oldestDays: summary.oldestWaitingDaysByBranch!.clientProject,
      }),
    },
    {
      type: 'role',
      label: '역할',
      count: summary.pendingByBranch.role,
      ...(hasPerBranchStats && {
        confidence: summary.confidenceByBranch!.role,
        oldestDays: summary.oldestWaitingDaysByBranch!.role,
      }),
    },
    {
      type: 'tech',
      label: '기술',
      count: summary.pendingByBranch.tech,
      ...(hasPerBranchStats && {
        confidence: summary.confidenceByBranch!.tech,
        oldestDays: summary.oldestWaitingDaysByBranch!.tech,
      }),
    },
  ]

  const pendingOverview: PendingOverview | undefined = hasPerBranchStats
    ? undefined
    : {
        confidence: summary.confidenceBands,
        oldestDays: summary.oldestWaitingDays,
      }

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

  return { progress, pendingByType, pendingOverview, dailyApprovals, repeatedUnmatched }
}

/** 관리자 홈 요약 — GET /api/v1/admin/dashboard/summary 연동 */
export function useDashboardSummary(top = 10) {
  const session = useQuerySession()
  // 탭으로 돌아오면 다시 받음 (검토 목록 · 사이드바 개수와 같게. 그동안 다른 관리자가 처리했을 수 있음)
  const query = useQuery({ ...dashboardQueries.summary(session, top), refetchOnWindowFocus: true })

  const mapped = useMemo(() => {
    if (!query.data) {
      return {
        progress: EMPTY_PROGRESS,
        pendingByType: EMPTY_PENDING,
        pendingOverview: EMPTY_OVERVIEW,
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
