import { SidebarItem, type IconName } from '@/common/components'
import { useOpenReviewCount } from '@/features/review'
import { PATHS } from '@/router/paths'

import RailItem from './RailItem'

interface NavItem {
  to: string
  icon: IconName
  label: string
  end?: boolean
  count?: number
}

const NAV_ITEMS: NavItem[] = [
  { to: PATHS.ADMIN_HOME, icon: 'home', label: '홈', end: true },
  { to: PATHS.ADMIN_REVIEW, icon: 'check', label: '검토 대기' },
  { to: PATHS.ADMIN_ALIAS_DICTIONARY, icon: 'book', label: '별칭 사전' },
  { to: PATHS.ADMIN_MASTER, icon: 'database', label: '마스터 데이터' },
  { to: PATHS.ADMIN_CHANGE_LOG, icon: 'history', label: '처리 내역' },
]

/** User2 사이드바 메뉴 (Figma 홈 v2 – 색 · 오렌지 178:4077) */
export default function AdminNav() {
  // 검토 대기 화면과 같은 캐시. 불러오기 전, 실패, 권한 없음(null)이면 개수 없이
  const pendingCount = useOpenReviewCount().data ?? undefined

  return (
    <nav aria-label="관리자 메뉴" className="flex flex-col gap-0.5">
      {NAV_ITEMS.map((item) => (
        <SidebarItem
          key={item.to}
          {...item}
          count={item.to === PATHS.ADMIN_REVIEW ? pendingCount : item.count}
        />
      ))}
    </nav>
  )
}

/** 접힌 사이드바(레일)의 관리자 메뉴. 아이콘만, 검토 대기는 개수 배지 (펼친 메뉴와 같은 캐시) */
export function AdminRail() {
  const pendingCount = useOpenReviewCount().data ?? undefined
  return (
    <>
      {NAV_ITEMS.map((item) => (
        <RailItem
          key={item.to}
          icon={item.icon}
          label={item.label}
          to={item.to}
          end={item.end}
          count={item.to === PATHS.ADMIN_REVIEW ? pendingCount : undefined}
        />
      ))}
    </>
  )
}
