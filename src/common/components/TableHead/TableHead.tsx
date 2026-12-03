import type { ReactNode } from 'react'

import { cn } from '@/common/utils/cn'

interface TableHeadProps {
  /** 열 이름 칸들. 행과 같은 너비 클래스(w-* · flex-1)를 씀 */
  children: ReactNode
  /** 앞에 선택 칸이 있는 표처럼 왼쪽 여백만 다를 때 (예: pl-11.5) */
  className?: string
}

/**
 * 관리자 표 열 이름 줄 — 다섯 표(검토 대기 · 수정 요청 · 별칭 사전 · 마스터 · 처리 내역)가 같이 씀.
 * 행(TABLE_ROW)과 같은 가로 여백 · 칸 간격. 아래 목록처럼 스크롤바 자리를 비워 둬서 스크롤바가 생겨도 오른쪽 열이 안 어긋남
 */
export default function TableHead({ children, className }: TableHeadProps) {
  return (
    <div
      aria-hidden
      className={cn(
        'flex shrink-0 [scrollbar-gutter:stable] gap-3.5 overflow-hidden rounded-control bg-page px-3.5 py-2.25 text-small-medium text-placeholder',
        className,
      )}
    >
      {children}
    </div>
  )
}
