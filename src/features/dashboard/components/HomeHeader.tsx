import { useState } from 'react'

import { Icon } from '@/common/components'
import { formatDateWithWeekday } from '@/common/utils/date'

interface HomeHeaderProps {
  adminName: string
}

/** 관리자 홈 맨 위 — 인사 · 오늘 날짜 */
export default function HomeHeader({ adminName }: HomeHeaderProps) {
  // 화면을 연 날짜 (렌더마다 새로 계산하지 않도록 처음 한 번만)
  const [today] = useState(() => formatDateWithWeekday(new Date()))

  return (
    <header className="flex items-center justify-between gap-4">
      <h1 className="min-w-0 truncate text-title-page text-primary">
        안녕하세요, {adminName} 관리자님
      </h1>

      <div className="flex h-10.5 shrink-0 items-center gap-2 rounded-control border border-subtle bg-surface pr-4 pl-3.5">
        <Icon name="calendar" size={18} className="text-icon-default" />
        <span className="text-body-medium text-primary">{today}</span>
      </div>
    </header>
  )
}
