import { useState } from 'react'

import { Icon } from '@/common/components'
import { formatDateWithWeekday } from '@/common/utils/date'

interface HomeHeaderProps {
  adminName: string
}

/** 관리자 홈 맨 위 — 인사 · 오늘 날짜 · 검색 */
export default function HomeHeader({ adminName }: HomeHeaderProps) {
  // 화면을 연 날짜 (렌더마다 새로 계산하지 않도록 처음 한 번만)
  const [today] = useState(() => formatDateWithWeekday(new Date()))

  return (
    <header className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h1 className="truncate text-title-page text-primary">안녕하세요, {adminName} 관리자님</h1>
        <p className="text-body-lead text-secondary">오늘도 좋은 하루입니다.</p>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <div className="flex h-10.5 items-center gap-2 rounded-control border border-subtle bg-surface pr-4 pl-3.5">
          <Icon name="calendar" size={18} className="text-icon-default" />
          <span className="text-body-medium text-primary">{today}</span>
        </div>

        {/* TODO: 검색 결과 화면이 정해지면 연결 */}
        <label className="flex h-10.5 w-60 items-center gap-2 rounded-control border border-subtle bg-surface px-3.5 transition-colors focus-within:border-focus not-focus-within:hover:border-strong">
          <Icon name="search" size={18} className="text-icon-default" />
          <input
            type="search"
            aria-label="이름 · 표기 · 코드 검색"
            placeholder="이름 · 표기 · 코드 검색"
            className="min-w-0 flex-1 bg-transparent text-body text-primary outline-none placeholder:text-placeholder"
          />
        </label>
      </div>
    </header>
  )
}
