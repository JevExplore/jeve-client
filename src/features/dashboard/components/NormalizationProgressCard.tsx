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
  const {
    total,
    autoConfirmed,
    reviewed,
    pending,
    inProgress = 0,
    pendingCards,
    held = 0,
  } = progress
  const unit = progress.unit === 'cell' ? '건' : '행'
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
      {/* 글자는 줄바꿈하지 않음. 한 줄에 다 안 들어가면 범례 묶음 전체가 제목 아래 줄로 내려감 */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 whitespace-nowrap">
        <h2 className="text-body text-secondary">정규화 진행률</h2>
        <div className="flex gap-3.5">
          <LegendItem dotClassName="bg-data-positive">
            자동 확정 {format(autoConfirmed)}
            {unit}
          </LegendItem>
          <LegendItem dotClassName="bg-data-negative">
            검토 완료 {format(reviewed)}
            {unit}
          </LegendItem>
          {inProgress > 0 && (
            <LegendItem dotClassName="bg-data-caution">
              진행 중 {format(inProgress)}
              {unit}
            </LegendItem>
          )}
          <LegendItem dotClassName="bg-data-idle">
            대기 {format(pending)}
            {unit}
          </LegendItem>
        </div>
      </div>

      <p className="flex items-end gap-2.5">
        <span className="text-title-large text-primary">{percent}%</span>
        <span className="pb-1 text-body whitespace-nowrap text-placeholder">
          {format(total)}
          {unit} 중 {format(confirmed)}
          {unit} 확정
          {held > 0 && <> · 수정 요청 {format(held)}건</>}
          {/* 막대는 행 단위, 검토 대기 목록·유형별 대기는 카드 단위라 대기 카드 수도 같이 보여 같은 숫자를 찾을 수 있게.
              범례에 붙이면 좁은 창에서 범례가 카드 밖으로 넘쳐서 여기에 둠 */}
          {pendingCards !== undefined && <> · 검토 대기 카드 {format(pendingCards)}건</>}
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
