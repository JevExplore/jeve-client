import { LegendItem } from '@/common/components'

import type { NormalizationProgress } from '../types'
import DashboardCard from './DashboardCard'

const format = (n: number) => n.toLocaleString('ko-KR')

/** 정규화 진행률 — 자동 확정 · 검토 완료 · 대기 비율 막대 */
export default function NormalizationProgressCard({
  progress,
}: {
  progress: NormalizationProgress
}) {
  const { total, autoConfirmed, reviewed, pending, inProgress = 0, pendingCards } = progress
  const confirmed = autoConfirmed + reviewed
  const percent = total === 0 ? 0 : Math.floor((confirmed / total) * 1000) / 10

  const segments = [
    { key: 'auto', value: autoConfirmed, className: 'bg-data-positive' },
    { key: 'reviewed', value: reviewed, className: 'bg-data-negative' },
    ...(inProgress > 0
      ? [{ key: 'inProgress', value: inProgress, className: 'bg-data-caution' }]
      : []),
    { key: 'pending', value: pending, className: 'bg-data-idle' },
  ]

  return (
    <DashboardCard className="gap-2 px-5 py-4.5">
      <div className="flex items-center justify-between">
        <h2 className="text-body text-secondary">정규화 진행률</h2>
        <div className="flex gap-3.5">
          <LegendItem dotClassName="bg-data-positive">
            자동 확정 {format(autoConfirmed)}행
          </LegendItem>
          <LegendItem dotClassName="bg-data-negative">검토 완료 {format(reviewed)}행</LegendItem>
          {inProgress > 0 && (
            <LegendItem dotClassName="bg-data-caution">진행 중 {format(inProgress)}행</LegendItem>
          )}
          {/* 막대는 행 단위, 검토 대기 목록·유형별 대기는 카드 단위라 대기는 둘 다 보여 같은 숫자를 찾을 수 있게 */}
          <LegendItem dotClassName="bg-data-idle">
            대기 {format(pending)}행
            {pendingCards !== undefined && <> · 카드 {format(pendingCards)}건</>}
          </LegendItem>
        </div>
      </div>

      <p className="flex items-end gap-2.5">
        <span className="text-title-large text-primary">{percent}%</span>
        <span className="pb-1 text-body text-placeholder">
          {format(total)}행 중 {format(confirmed)}행 확정
        </span>
      </p>

      <div
        role="img"
        aria-label={`정규화 진행률 ${percent}%`}
        className="flex h-2.5 gap-0.5 overflow-hidden rounded-full"
      >
        {segments.map((s) => (
          <span key={s.key} className={s.className} style={{ flexGrow: s.value }} />
        ))}
      </div>
    </DashboardCard>
  )
}
