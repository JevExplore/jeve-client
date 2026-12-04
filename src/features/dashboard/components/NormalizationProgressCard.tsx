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
    // 수정 요청도 전체에 들어가므로 막대에 자리를 줌 (안 주면 확정 색이 막대를 다 채워 비율과 어긋남)
    ...(held > 0 ? [{ key: 'held', value: held, className: 'bg-data-held' }] : []),
  ]

  return (
    <DashboardCard className="gap-2 px-5 py-4.5">
      {/* 항목 안의 글자는 줄바꿈하지 않고(whitespace-nowrap), 자리가 모자라면 항목 사이에서 줄이 바뀜.
          제목 아래로 범례 묶음이 내려가고, 범례도 항목 단위로 다음 줄로 감 */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 whitespace-nowrap">
        <h2 className="text-body text-secondary">정규화 진행률</h2>
        <div className="flex min-w-0 flex-wrap gap-x-3.5 gap-y-1">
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
          {held > 0 && (
            <LegendItem dotClassName="bg-data-held">수정 요청 {format(held)}건</LegendItem>
          )}
        </div>
      </div>

      <p className="flex flex-wrap items-end gap-x-2.5 gap-y-0.5 whitespace-nowrap">
        <span className="text-title-large text-primary">{percent}%</span>
        <span className="pb-1 text-body text-placeholder">
          {format(total)}
          {unit} 중 {format(confirmed)}
          {unit} 확정
        </span>
        {/* 옛 jev(행 단위)일 때만: 막대는 행 단위, 검토 대기 목록·유형별 대기는 카드 단위라 대기 카드 수도 같이 보여 같은 숫자를 찾을 수 있게 */}
        {pendingCards !== undefined && (
          <span className="pb-1 text-body text-placeholder">
            · 검토 대기 카드 {format(pendingCards)}건
          </span>
        )}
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
