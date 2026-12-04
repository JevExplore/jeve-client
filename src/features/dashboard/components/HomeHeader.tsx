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
    <header className="flex items-end justify-between gap-4">
      <h1 className="min-w-0 truncate text-title-page text-primary">
        안녕하세요, {adminName} 관리자님
      </h1>

      {/* 날짜만 진행률 카드 쪽으로 8px 내리고 오른쪽 끝에서 8px 안으로 (제목 줄 간격은 그대로) */}
      <div className="flex shrink-0 translate-y-2 items-center gap-2 pr-2">
        <Icon name="calendar" size={18} className="text-icon-default" />
        <span className="text-body-medium text-primary">{today}</span>
      </div>
    </header>
  )
}
