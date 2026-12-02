import { useMatch } from 'react-router'

import { useDisplayName } from '@/common/hooks/useDisplayName'
import { HistorySidebar, useSyncQuestionHistories } from '@/features/history'
import { PATHS } from '@/router/paths'

import RailItem from './components/RailItem'
import SidebarLayout from './components/SidebarLayout'

/** User1 · 인재 검색 레이아웃 (User2와 같은 사이드바 틀 + 질문 기록) */
export default function UserLayout() {
  const name = useDisplayName('사용자')
  useSyncQuestionHistories()
  // 그래프 화면은 넓게 쓰도록 사이드바를 본문 위로 덮어서 염
  const onResult = useMatch(PATHS.SEARCH_RESULT) !== null

  return (
    <SidebarLayout
      user={{ name, role: 'User1 · 인재 검색' }}
      home={PATHS.USER_HOME}
      overlay={onResult}
      rail={(expand) => (
        <>
          <RailItem icon="plus" label="새 질문" to={PATHS.USER_HOME} end emphasized />
          <RailItem icon="history" label="질문 기록 펼치기" onClick={expand} />
        </>
      )}
    >
      <HistorySidebar />
    </SidebarLayout>
  )
}
