import { useDisplayName } from '@/common/hooks/useDisplayName'
import { HistorySidebar } from '@/features/history'
import { MOCK_USER } from '@/mocks/user'

import SidebarLayout from './components/SidebarLayout'

/** User1 · 인재 검색 레이아웃 (User2와 같은 사이드바 틀 + 질문 기록) */
export default function UserLayout() {
  const name = useDisplayName(MOCK_USER.name)

  return (
    <SidebarLayout user={{ name, role: 'User1 · 인재 검색' }}>
      <HistorySidebar />
    </SidebarLayout>
  )
}
