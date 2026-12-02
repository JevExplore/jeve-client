import type { ComponentType } from 'react'
import { createBrowserRouter, type RouteObject } from 'react-router'

import { GuestOnly, RequireRole } from '@/router/guards'
import LandingError from '@/router/LandingError'
import LandingRoute from '@/router/LandingRoute'
import { PATHS } from '@/router/paths'

/** 화면 코드를 그 주소에 들어갈 때 불러옴 (화면별로 번들을 나눔) */
const lazyPage = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
})

// 개발 중에만 열리는 화면
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [{ path: PATHS.DESIGN_SYSTEM, lazy: lazyPage(() => import('@/pages/DesignSystemPage')) }]
  : []

export const router = createBrowserRouter([
  // 랜딩 · 로그인 화면은 로그인 안 한 사람만 (로그인했으면 역할 첫 화면으로). 아래 두 묶음은 역할별로만 (src/router/guards.tsx)
  {
    // 프로필 메뉴 로그아웃(state.signOut)도 여기서 처리함. 랜딩을 이 묶음 밖으로 옮기면 로그아웃 없이 랜딩만 보임
    element: <GuestOnly />,
    children: [
      { index: true, element: <LandingRoute />, errorElement: <LandingError /> },
      { path: PATHS.LOGIN, lazy: lazyPage(() => import('@/pages/LoginPage')) },
    ],
  },
  {
    element: <RequireRole role="USER" />,
    children: [
      {
        lazy: lazyPage(() => import('@/layouts/UserLayout')),
        children: [
          { path: PATHS.USER_HOME, lazy: lazyPage(() => import('@/pages/user/UserHomePage')) },
          {
            path: PATHS.SEARCH_RESULT,
            lazy: lazyPage(() => import('@/pages/user/SearchResultPage')),
          },
        ],
      },
    ],
  },
  {
    element: <RequireRole role="ADMIN" />,
    children: [
      {
        lazy: lazyPage(() => import('@/layouts/AdminLayout')),
        children: [
          { path: PATHS.ADMIN_HOME, lazy: lazyPage(() => import('@/pages/admin/AdminHomePage')) },
          { path: PATHS.ADMIN_REVIEW, lazy: lazyPage(() => import('@/pages/admin/ReviewPage')) },
          {
            path: PATHS.ADMIN_CHANGE_REQUESTS,
            lazy: lazyPage(() => import('@/pages/admin/ChangeRequestPage')),
          },
          {
            path: PATHS.ADMIN_ALIAS_DICTIONARY,
            lazy: lazyPage(() => import('@/pages/admin/AliasDictionaryPage')),
          },
          { path: PATHS.ADMIN_MASTER, lazy: lazyPage(() => import('@/pages/admin/MasterPage')) },
          {
            path: PATHS.ADMIN_CHANGE_LOG,
            lazy: lazyPage(() => import('@/pages/admin/ChangeLogPage')),
          },
        ],
      },
    ],
  },
  ...devRoutes,
  { path: '*', lazy: lazyPage(() => import('@/pages/NotFoundPage')) },
])
