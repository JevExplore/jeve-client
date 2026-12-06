import { useEffect, useRef } from 'react'
import {
  matchPath,
  matchRoutes,
  Navigate,
  Outlet,
  parsePath,
  useLocation,
  useNavigate,
} from 'react-router'

import { logout } from '@/api/session'
import { useAuthStore } from '@/common/stores/auth-store'
import { useHistoryStore } from '@/features/history'
import type { UserRole } from '@/common/types/auth'
import GuestTransitionProvider from '@/router/GuestTransitionProvider'
import { homePathOf, PATHS } from '@/router/paths'

/**
 * 로그인한 사람만, 그리고 이 역할만 들어오는 화면. 화면을 가릴 뿐이고 실제 권한은 서버가 API마다 다시 봄.
 * - 새로고침 직후 refresh 쿠키로 복구하는 동안은 아무것도 안 그림 (복구 전에 로그인 화면으로 튕기지 않게)
 * - 로그인 안 했으면 /login으로. 로그인 뒤 원래 가려던 주소로 돌아오게 from을 넘김
 * - 역할이 다르면 자기 첫 화면으로 (USER가 /admin → /search)
 */
export function RequireRole({ role }: { role: UserRole }) {
  const location = useLocation()
  const status = useAuthStore((state) => state.status)
  const accessToken = useAuthStore((state) => state.accessToken)
  const currentRole = useAuthStore((state) => state.role)

  if (status === 'restoring') return null
  if (!accessToken || !currentRole) {
    // 쿼리, 해시까지 넘겨서 로그인 뒤 같은 상태로 돌아오게
    const from = location.pathname + location.search + location.hash
    return <Navigate to={PATHS.LOGIN} replace state={{ from }} />
  }
  if (currentRole !== role) return <Navigate to={homePathOf(currentRole)} replace />
  return <Outlet />
}

/**
 * 로그인 화면. 로그인돼 있으면 보낼 곳을 여기 한 곳에서 정함 (로그인 직후 포함).
 * 가드가 넘긴 원래 주소가 이 역할 화면이면 거기로, 아니면 역할 첫 화면으로. 복구 중에는 결과를 기다림
 */
export function GuestOnly() {
  const location = useLocation()
  const status = useAuthStore((state) => state.status)
  const accessToken = useAuthStore((state) => state.accessToken)
  const role = useAuthStore((state) => state.role)
  const navigate = useNavigate()
  // 프로필 메뉴의 로그아웃: 랜딩으로 옮겨 온 뒤 여기서 로그아웃 (그 전 화면은 이미 내려가서 /login으로 안 보냄)
  // 비울 때까지는 첫 화면으로 되돌리지 않고 기다림. 서버 refresh token 폐기는 logout이 뒤에서 이어서 함
  const signingOut = (location.state as { signOut?: unknown } | null)?.signOut === true
  // 이력 항목 하나당 한 번만 처리 (StrictMode가 effect를 다시 돌려도 로그아웃 요청이 두 번 안 나가게)
  const handledSignOutKeyRef = useRef<string | null>(null)
  // 복구가 끝나면 토큰이 있을 때만 로그아웃하고, 토큰 유무와 상관없이 표시를 지움
  // (다른 탭 로그아웃 알림으로 토큰이 먼저 비워졌어도 표시가 남으면, 나중에 복구된 새 세션을 다시 로그아웃시킴)
  useEffect(() => {
    if (!signingOut || status === 'restoring' || handledSignOutKeyRef.current === location.key)
      return
    handledSignOutKeyRef.current = location.key
    if (useAuthStore.getState().accessToken) void logout()
    void navigate(location.pathname, { replace: true, state: null })
  }, [signingOut, status, location.key, location.pathname, navigate])

  if (status === 'restoring') return null
  if (accessToken && role && signingOut) return null
  if (accessToken && role) {
    const home = homePathOf(role)
    const from = (location.state as { from?: unknown } | null)?.from
    const pathname = typeof from === 'string' ? (parsePath(from).pathname ?? '') : ''
    const allowed = typeof from === 'string' && matchPath(`${home}/*`, pathname) !== null
    // 돌아갈 곳이 검색 결과인데 그 기록이 없으면(다른 탭 로그아웃으로 기록이 비워진 뒤 재로그인) 첫 화면으로
    // 라우터와 같은 방식으로 ID를 읽음 (%73처럼 인코딩된 주소도 실제 결과 화면과 같은 ID로)
    const questionId = matchRoutes([{ path: PATHS.SEARCH_RESULT }], pathname)?.[0]?.params
      .questionId
    const missingResult =
      questionId !== undefined &&
      !useHistoryStore.getState().records.some((record) => record.id === questionId)
    return <Navigate to={allowed && !missingResult ? from : home} replace />
  }
  return (
    <GuestTransitionProvider>
      <Outlet />
    </GuestTransitionProvider>
  )
}
