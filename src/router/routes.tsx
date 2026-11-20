import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'

import AdminLayout from '@/layouts/AdminLayout'
import UserLayout from '@/layouts/UserLayout'
import AdminHomePage from '@/pages/admin/AdminHomePage'
import AliasDictionaryPage from '@/pages/admin/AliasDictionaryPage'
import ChangeLogPage from '@/pages/admin/ChangeLogPage'
import MasterPage from '@/pages/admin/MasterPage'
import ReviewPage from '@/pages/admin/ReviewPage'
import DesignSystemPage from '@/pages/DesignSystemPage'
import LoginPage from '@/pages/LoginPage'
import NotFoundPage from '@/pages/NotFoundPage'
import SearchResultPage from '@/pages/user/SearchResultPage'
import UserHomePage from '@/pages/user/UserHomePage'
import { PATHS } from '@/router/paths'

// 개발 중에만 열리는 화면
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [{ path: PATHS.DESIGN_SYSTEM, element: <DesignSystemPage /> }]
  : []

export const router = createBrowserRouter([
  { index: true, element: <Navigate to={PATHS.LOGIN} replace /> },
  { path: PATHS.LOGIN, element: <LoginPage /> },
  {
    element: <UserLayout />,
    children: [
      { path: PATHS.USER_HOME, element: <UserHomePage /> },
      { path: PATHS.SEARCH_RESULT, element: <SearchResultPage /> },
    ],
  },
  {
    element: <AdminLayout />,
    children: [
      { path: PATHS.ADMIN_HOME, element: <AdminHomePage /> },
      { path: PATHS.ADMIN_REVIEW, element: <ReviewPage /> },
      { path: PATHS.ADMIN_ALIAS_DICTIONARY, element: <AliasDictionaryPage /> },
      { path: PATHS.ADMIN_MASTER, element: <MasterPage /> },
      { path: PATHS.ADMIN_CHANGE_LOG, element: <ChangeLogPage /> },
    ],
  },
  ...devRoutes,
  { path: '*', element: <NotFoundPage /> },
])
