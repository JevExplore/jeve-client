import { isAxiosError } from 'axios'

import { SidebarItem, type IconName } from '@/common/components'
import { useOpenReviewCount } from '@/features/review'
import { PATHS } from '@/router/paths'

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
  // 검토 대기 화면과 같은 캐시. 불러오기 전이거나 권한이 없어졌으면(401, 403) 개수 없이
  const reviews = useOpenReviewCount()
  const status = isAxiosError(reviews.error) ? reviews.error.response?.status : undefined
  const pendingCount = status === 401 || status === 403 ? undefined : reviews.data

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
