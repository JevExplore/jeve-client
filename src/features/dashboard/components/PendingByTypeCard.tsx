import { LegendItem } from '@/common/components'
import { cn } from '@/common/utils/cn'
import { PATHS } from '@/router/paths'

import type { ReviewType } from '@/common/types/review'

import type { PendingByType } from '../types'
import ConfidenceBar from './ConfidenceBar'
import DashboardCard from './DashboardCard'
import DonutChart from './charts/DonutChart'

// Figma 시안의 유형별 도넛 색
const TYPE_STROKE: Record<ReviewType, string> = {
  project: 'stroke-data-negative',
  role: 'stroke-data-caution',
  tech: 'stroke-data-positive',
}

/** 이 일수 이상 기다린 항목은 빨간 글자 */
const LONG_WAIT_DAYS = 3

/** 유형별 대기 — 도넛 + 유형별 건수 · 신뢰도 분포 · 가장 오래된 대기 */
export default function PendingByTypeCard({ items }: { items: PendingByType[] }) {
  const total = items.reduce((acc, item) => acc + item.count, 0)

  return (
    <DashboardCard
      title="유형별 대기"
      link={{ label: '검토 대기로 가기', to: PATHS.ADMIN_REVIEW }}
      className="flex-1 gap-4"
    >
      <div className="flex items-center gap-10">
        <DonutChart
          label={`유형별 검토 대기 ${total}건`}
          total={total}
          caption="대기 중"
          segments={items.map((item) => ({
            key: item.type,
            value: item.count,
            strokeClassName: TYPE_STROKE[item.type],
          }))}
        />

        <div className="flex min-w-0 flex-col">
          <table className="table-fixed border-collapse">
            <thead>
              <tr className="border-b border-divider text-left text-small text-placeholder">
                <th className="w-38 pb-2.5 font-normal">유형</th>
                <th className="w-16 pb-2.5 font-normal">대기</th>
                <th className="w-47 pb-2.5 font-normal">신뢰도 분포</th>
                <th className="w-16 pb-2.5 text-right font-normal">가장 오래된</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.type} className="h-15 border-b border-divider last:border-b-0">
                  <td className="truncate pr-3 text-label-nav text-primary">{item.label}</td>
                  <td className="pr-3 text-label-strong text-primary">{item.count}건</td>
                  <td className="pr-3">
                    <ConfidenceBar confidence={item.confidence} />
                  </td>
                  <td
                    className={cn(
                      'text-right text-body-medium',
                      item.oldestDays >= LONG_WAIT_DAYS ? 'text-error' : 'text-secondary',
                    )}
                  >
                    {item.oldestDays}일째
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex items-center gap-3.5 pt-3.5">
            <span className="text-small-medium text-placeholder">신뢰도</span>
            <LegendItem dotClassName="bg-data-positive" className="text-placeholder">
              높음
            </LegendItem>
            <LegendItem dotClassName="bg-data-caution" className="text-placeholder">
              중간
            </LegendItem>
            <LegendItem dotClassName="bg-data-negative" className="text-placeholder">
              낮음 · 직접 확인 필요
            </LegendItem>
          </div>
        </div>
      </div>
    </DashboardCard>
  )
}
