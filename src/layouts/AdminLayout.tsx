import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useBlocker } from 'react-router'

import { getQuerySession, masterQueries } from '@/api/query-keys'
import { useDisplayName } from '@/common/hooks/useDisplayName'
import { PATHS } from '@/router/paths'

import AdminNav, { AdminRail } from './components/AdminNav'
import SidebarLayout from './components/SidebarLayout'

/** User2 · 정규화 관리 레이아웃 (User1과 같은 사이드바 틀 + 관리자 메뉴) */
export default function AdminLayout() {
  const name = useDisplayName('관리자')
  const queryClient = useQueryClient()
  const blocker = useBlocker(
    ({ nextLocation }) =>
      !nextLocation.state?.signOut &&
      queryClient.isMutating({
        mutationKey: masterQueries.create(getQuerySession()),
        exact: true,
      }) > 0,
  )
  useEffect(() => {
    if (blocker.state === 'blocked') blocker.reset()
  }, [blocker])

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
