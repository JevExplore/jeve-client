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
    // 아래 설명 문구를 뺀 뒤로 카드 사이 간격(gap-4)이 넓어 보여서 인사 줄 아래만 8px 붙임
    <header className="-mb-2 flex items-end justify-between gap-4">
      <h1 className="min-w-0 truncate text-title-page text-primary">
        안녕하세요, {adminName} 관리자님
      </h1>

      <div className="flex shrink-0 items-center gap-2">
        <Icon name="calendar" size={18} className="text-icon-default" />
        <span className="text-body-medium text-primary">{today}</span>
      </div>
    </header>
  )
}
