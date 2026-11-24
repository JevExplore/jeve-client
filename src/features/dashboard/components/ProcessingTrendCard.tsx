import { LegendItem } from '@/common/components'

import type { DailyApproval } from '../types'
import DashboardCard from './DashboardCard'
import TrendLineChart from './charts/TrendLineChart'

/** 처리 추이 — 이번 주 요일별 승인 건수 */
export default function ProcessingTrendCard({ data }: { data: DailyApproval[] }) {
  const total = data.reduce((acc, d) => acc + d.count, 0)

  return (
    <DashboardCard
      title="처리 추이"
      // TODO: 기간 선택(이번 주 · 지난 주 …)이 정해지면 드롭다운으로 교체
      action={
        <span className="shrink-0 rounded-md border border-subtle px-2.5 py-1.25 text-small-medium text-secondary">
          이번 주
        </span>
      }
      className="w-95 shrink-0 gap-4"
    >
      <LegendItem dotClassName="bg-data-positive" className="text-body text-primary">
        승인 {total}
      </LegendItem>
      <TrendLineChart data={data} />
    </DashboardCard>
  )
}
