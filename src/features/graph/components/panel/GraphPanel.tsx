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
  /** 왼쪽 아래 배치 (자유 · 열) */
  toolbar: ReactNode
  /** 후속 질문 입력창 오른쪽 (처음으로) */
  inputAction?: ReactNode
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
  inputAction,
  queryResult,
  suggestions,
  onAsk,
  className,
}: GraphPanelProps) {
  return (
    <section
      aria-label="관계 그래프"
      className={cn(
        '@container relative min-w-0 overflow-hidden rounded-lg border border-subtle bg-surface',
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
      {/* 질의 결과는 아래 도구 모음 위까지만 (좁으면 도구 모음이 위로 쌓여서 더 위에서 끊김) */}
      {queryResult && (
        <div className="pointer-events-none absolute top-24 bottom-45 left-6 @4xl:bottom-31">
          {/* 패널 높이만 막고 스크롤은 패널 안 목록에만 (머리 줄의 '강조 지우기'는 늘 보이게) */}
          <div className="pointer-events-auto flex max-h-full w-fit *:max-h-full">
            {queryResult}
          </div>
        </div>
      )}
      {/* 넓으면 도구 모음은 왼쪽 아래, 질문 입력은 가운데. 좁으면(사이드바 레일 + 필터가 열린 1024px 등)
          입력이 0px로 찌그러지지 않게 도구 모음 아래로 내려서 오른쪽 확대 버튼 자리만 비우고 꽉 채움 */}
      <div className="pointer-events-none absolute inset-x-6 bottom-5 flex flex-col items-start gap-3 pr-14 @4xl:block @4xl:pr-0">
        <div className="pointer-events-auto @4xl:absolute @4xl:bottom-0 @4xl:left-0">{toolbar}</div>
        {/* 넓으면 입력창이 패널 가운데에 오고 처음으로는 그 오른쪽에 붙음 (둘을 묶어 가운데 두면 왼쪽으로 쏠려 보임).
            양옆 15rem은 왼쪽 도구 모음, 오른쪽 처음으로 · 확대 버튼 자리 */}
        <div className="flex w-full flex-col items-center gap-2.5 *:pointer-events-auto @4xl:absolute @4xl:bottom-0 @4xl:left-1/2 @4xl:w-140 @4xl:max-w-[calc(100%-30rem)] @4xl:-translate-x-1/2">
          {suggestions}
          <div className="relative flex w-full items-center gap-2">
            <FollowUpInput onAsk={onAsk} className="min-w-0 flex-1" />
            <div className="shrink-0 @4xl:absolute @4xl:top-0 @4xl:left-full @4xl:ml-2">
              {inputAction}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
