import { useDisplayName } from '@/common/hooks/useDisplayName'
import { MOCK_ADMIN } from '@/mocks/admin'
import { PATHS } from '@/router/paths'

import AdminNav, { AdminRail } from './components/AdminNav'
import SidebarLayout from './components/SidebarLayout'

/** User2 · 정규화 관리 레이아웃 (User1과 같은 사이드바 틀 + 관리자 메뉴) */
export default function AdminLayout() {
  const name = useDisplayName(MOCK_ADMIN.name)

  return (
    <SidebarLayout
      user={{ name, role: 'User2 · 정규화 검토' }}
      home={PATHS.ADMIN_HOME}
      rail={() => <AdminRail />}
    >
      <AdminNav />
    </SidebarLayout>
  )
}
