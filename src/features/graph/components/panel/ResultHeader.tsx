import { useEffect, useRef } from 'react'

import { cn } from '@/common/utils/cn'

import { HEAD_HALO } from './head-halo'

interface ResultHeaderProps {
  title: string
  /** 지금 보이는 결과 인물 수 (필터로 숨긴 사람 뺌. 오른쪽 결과 인물 목록 · 버튼과 같은 값) */
  count: number
  /** 검색 기준 요약 (예: 같은 사업 (모든 단계)). 조건이 없으면 생략 */
  criteria?: string
  /** 고객사 · 사업 코드 (예: SK하이닉스 · 사업 B0012). 없으면 생략 */
  scope?: string
  /** 처음 그릴 때 포커스가 어디에도 없으면 제목으로 옮김 (질문 단계를 옮기면 누르던 버튼이 사라짐) */
  takeFocus?: boolean
}

/** Figma Graph Panel / Header (82:225) — 질문 · 결과 수 · 검색 기준 */
export default function ResultHeader({
  title,
  count,
  criteria,
  scope,
  takeFocus = false,
}: ResultHeaderProps) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (takeFocus && document.activeElement === document.body) {
      titleRef.current?.focus({ preventScroll: true })
    }
  }, [takeFocus])
  return (
    // max-w-full: 좁을 때 GraphPanel 머리가 세로로 쌓이면(items-start) 글 길이만큼 넓어져서 말줄임 없이 잘림
    // items-start: 줄마다 글 길이만큼만 흰 바탕이 깔리게 (칩 줄 오른쪽 빈 곳은 그래프가 비침)
    <div className="flex max-w-full min-w-0 flex-col items-start gap-2.5">
      {/* 제목은 말줄임(overflow-hidden)이라 바탕이 잘리지 않게 감싸는 쪽에 깖 */}
      <div className={cn(HEAD_HALO, 'max-w-full min-w-0')}>
        <h1
          ref={titleRef}
          tabIndex={-1}
          title={title}
          className="truncate text-title-page text-primary outline-none"
        >
          {title}
        </h1>
      </div>
      <div className={cn(HEAD_HALO, 'flex max-w-full min-w-0 flex-wrap items-center gap-2')}>
        <span className="max-w-44 shrink-0 truncate rounded-full bg-subtle px-3 py-1 text-label-strong text-primary">
          결과 {count}명
        </span>
        {criteria && (
          <span className="max-w-80 shrink-0 truncate rounded-full bg-subtle px-3 py-1 text-label-nav text-secondary">
            검색 기준 · {criteria}
          </span>
        )}
        {scope && (
          <span className="min-w-0 truncate text-body-large text-placeholder">{scope}</span>
        )}
      </div>
    </div>
  )
}
