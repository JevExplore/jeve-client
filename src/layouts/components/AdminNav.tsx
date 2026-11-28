import { SidebarItem, type IconName } from '@/common/components'
import { MOCK_REVIEW_PENDING_COUNT } from '@/mocks/admin'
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
  { to: PATHS.ADMIN_REVIEW, icon: 'check', label: '검토 대기', count: MOCK_REVIEW_PENDING_COUNT },
  { to: PATHS.ADMIN_ALIAS_DICTIONARY, icon: 'book', label: '별칭 사전' },
  { to: PATHS.ADMIN_MASTER, icon: 'database', label: '마스터 데이터' },
  { to: PATHS.ADMIN_CHANGE_LOG, icon: 'history', label: '처리 내역' },
]

/** User2 사이드바 메뉴 (Figma 홈 v2 – 색 · 오렌지 178:4077) */
export default function AdminNav() {
  return (
    <nav aria-label="관리자 메뉴" className="flex flex-col gap-0.5">
      {NAV_ITEMS.map((item) => (
        <SidebarItem key={item.to} {...item} />
      ))}
    </nav>
  )
}

/** 접힌 사이드바(레일)의 관리자 메뉴. 아이콘만 */
export function AdminRail() {
  return (
    <>
      {NAV_ITEMS.map((item) => (
        <RailItem key={item.to} icon={item.icon} label={item.label} to={item.to} end={item.end} />
      ))}
    </>
  )
}
