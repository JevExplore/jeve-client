import type { ReactNode } from 'react'

import { cn } from '@/common/utils/cn'

import FollowUpInput from '../query/FollowUpInput'
import GraphLegend from './GraphLegend'

interface GraphPanelProps {
  /** 머리 (질문 · 결과 수 · 검색 기준) */
  header: ReactNode
  /** 필터를 닫았을 때 오른쪽 위에 둘 필터 버튼 */
  filterButton?: ReactNode
  /** 관계 그래프 (패널을 꽉 채움) */
  canvas: ReactNode
  /** 왼쪽 아래 배치 · 처음으로 */
  toolbar: ReactNode
  /** 머리 아래 왼쪽에 띄우는 질의 결과 (질의 중일 때만) */
  queryResult?: ReactNode
  /** 후속 질문 입력 위의 질문 칩 */
  suggestions?: ReactNode
  /** 결과 안에서 다시 묻기 */
  onAsk: (question: string) => boolean
  className?: string
}

/** Figma Graph Panel (82:223) — 머리 · 범례 · 그래프 · 확대 버튼 · 질문 칩 · 후속 질문 */
export default function GraphPanel({
  header,
  filterButton,
  canvas,
  toolbar,
  queryResult,
  suggestions,
  onAsk,
  className,
}: GraphPanelProps) {
  return (
    <section
      aria-label="관계 그래프"
      className={cn(
        'relative min-w-0 overflow-hidden rounded-lg border border-subtle bg-surface',
        className,
      )}
    >
      {canvas}
      {/* 그래프 위에 떠 있는 머리 줄 — 빈 곳은 그래프를 끌 수 있게 통과시킴 */}
      <div className="pointer-events-none absolute inset-x-6 top-5 flex items-start justify-between gap-6 *:pointer-events-auto">
        {header}
        <div className={cn('flex shrink-0 items-center gap-5', !filterButton && 'pt-1.5')}>
          <GraphLegend />
          {filterButton}
        </div>
      </div>
      {queryResult && <div className="absolute top-24 left-6">{queryResult}</div>}
      <div className="absolute bottom-5 left-6">{toolbar}</div>
      <div className="pointer-events-none absolute bottom-5 left-1/2 flex w-140 max-w-[calc(100%-32rem)] -translate-x-1/2 flex-col items-center gap-2.5 *:pointer-events-auto">
        {suggestions}
        <FollowUpInput onAsk={onAsk} className="w-full" />
      </div>
    </section>
  )
}
