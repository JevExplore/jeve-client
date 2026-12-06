import { LegendItem } from '@/common/components'
import { cn } from '@/common/utils/cn'
import { PATHS } from '@/router/paths'

import type { ReviewType } from '@/common/types/review'

import type { PendingByType, PendingOverview } from '../types'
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

/** 유형별 대기 — 도넛 + 유형별 건수 + 전체 신뢰도 분포 · 최장 대기 일수 */
export default function PendingByTypeCard({
  items,
  overview,
}: {
  items: PendingByType[]
  overview?: PendingOverview
}) {
  const total = items.reduce((acc, item) => acc + item.count, 0)
  const showOverallSummary = Boolean(overview)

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

        <div className="flex min-w-0 flex-1 flex-col">
          <table className="w-full table-fixed border-collapse">
            <thead>
              <tr className="border-b border-divider text-left text-small text-placeholder">
                {/* 유형 · 대기 두 칸만 있으면 반씩. 고정 폭이면 표 폭에 맞춰 늘어나며 대기 칸이 오른쪽으로 밀림 */}
                <th className={cn('pb-2.5 font-normal', showOverallSummary ? 'w-1/2' : 'w-38')}>
                  유형
                </th>
                <th className={cn('pb-2.5 font-normal', showOverallSummary ? 'w-1/2' : 'w-16')}>
                  대기
                </th>
                {!showOverallSummary && (
                  <>
                    <th className="w-47 pb-2.5 font-normal">신뢰도 분포</th>
                    <th className="w-16 pb-2.5 text-right font-normal">가장 오래된</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.type} className="h-12 border-b border-divider last:border-b-0">
                  <td className="truncate pr-3 text-label-nav text-primary">{item.label}</td>
                  <td className="pr-3 text-label-strong text-primary">{item.count}건</td>
                  {!showOverallSummary && (
                    <>
                      <td className="pr-3">
                        {item.confidence && <ConfidenceBar confidence={item.confidence} />}
                      </td>
                      <td
                        className={cn(
                          'text-right text-body-medium',
                          (item.oldestDays ?? 0) >= LONG_WAIT_DAYS
                            ? 'text-error'
                            : 'text-secondary',
                        )}
                      >
                        {item.oldestDays != null ? `${item.oldestDays}일째` : '-'}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {overview && (
            <div className="mt-3 flex flex-col gap-2 border-t border-divider pt-3">
              <div className="flex items-center justify-between text-small text-secondary">
                <span className="text-small-medium text-primary">전체 대기 신뢰도 분포</span>
                <span>
                  가장 오래된 대기{' '}
                  <strong
                    className={cn(
                      'font-semibold',
                      (overview.oldestDays ?? 0) >= LONG_WAIT_DAYS ? 'text-error' : 'text-primary',
                    )}
                  >
                    {overview.oldestDays != null ? `${overview.oldestDays}일째` : '-'}
                  </strong>
                </span>
              </div>
              <ConfidenceBar confidence={overview.confidence} />
              <div className="flex items-center gap-3.5 pt-0.5">
                <LegendItem dotClassName="bg-data-positive" className="text-placeholder">
                  높음 {overview.confidence.high}
                </LegendItem>
                <LegendItem dotClassName="bg-data-caution" className="text-placeholder">
                  중간 {overview.confidence.medium}
                </LegendItem>
                <LegendItem dotClassName="bg-data-negative" className="text-placeholder">
                  낮음 {overview.confidence.low}
                </LegendItem>
              </div>
            </div>
          )}

          {!overview && (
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
          )}
        </div>
      </div>
    </DashboardCard>
  )
}
