import { useAdminName } from '@/common/hooks/useAdminName'

import AdminNav from './components/AdminNav'
import SidebarLayout from './components/SidebarLayout'

/** User2 · 정규화 관리 레이아웃 (User1과 같은 사이드바 틀 + 관리자 메뉴) */
export default function AdminLayout() {
  const name = useAdminName()

  return (
    <SidebarLayout user={{ name, role: 'User2 · 정규화 검토' }}>
      <AdminNav />
    </SidebarLayout>
  )
}
