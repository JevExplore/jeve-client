import { LegendItem } from '@/common/components'

import type { DailyApproval } from '../types'
import DashboardCard from './DashboardCard'
import TrendLineChart from './charts/TrendLineChart'

/** 처리 추이 — 이번 주 요일별 승인 건수 */
export default function ProcessingTrendCard({ data }: { data: DailyApproval[] }) {
  const total = data.reduce((acc, d) => acc + d.count, 0)

  return (
    <DashboardCard title="처리 추이" className="w-95 shrink-0 gap-4">
      <LegendItem dotClassName="bg-data-positive" className="text-body text-primary">
        승인 {total}
      </LegendItem>
      <TrendLineChart data={data} />
    </DashboardCard>
  )
}
