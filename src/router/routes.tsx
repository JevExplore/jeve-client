import type { ComponentType } from 'react'
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'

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
  { index: true, element: <Navigate to={PATHS.LOGIN} replace /> },
  { path: PATHS.LOGIN, lazy: lazyPage(() => import('@/pages/LoginPage')) },
  {
    lazy: lazyPage(() => import('@/layouts/UserLayout')),
    children: [
      { path: PATHS.USER_HOME, lazy: lazyPage(() => import('@/pages/user/UserHomePage')) },
      { path: PATHS.SEARCH_RESULT, lazy: lazyPage(() => import('@/pages/user/SearchResultPage')) },
    ],
  },
  {
    lazy: lazyPage(() => import('@/layouts/AdminLayout')),
    children: [
      { path: PATHS.ADMIN_HOME, lazy: lazyPage(() => import('@/pages/admin/AdminHomePage')) },
      { path: PATHS.ADMIN_REVIEW, lazy: lazyPage(() => import('@/pages/admin/ReviewPage')) },
      {
        path: PATHS.ADMIN_ALIAS_DICTIONARY,
        lazy: lazyPage(() => import('@/pages/admin/AliasDictionaryPage')),
      },
      { path: PATHS.ADMIN_MASTER, lazy: lazyPage(() => import('@/pages/admin/MasterPage')) },
      { path: PATHS.ADMIN_CHANGE_LOG, lazy: lazyPage(() => import('@/pages/admin/ChangeLogPage')) },
    ],
  },
  ...devRoutes,
  { path: '*', lazy: lazyPage(() => import('@/pages/NotFoundPage')) },
])
