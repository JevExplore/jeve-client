import { NavLink, Outlet } from 'react-router'

import { cn } from '@/common/utils/cn'
import { PATHS } from '@/router/paths'

const NAV_ITEMS = [
  { to: PATHS.ADMIN_HOME, label: '홈', end: true },
  { to: PATHS.ADMIN_REVIEW, label: '검토 대기' },
  { to: PATHS.ADMIN_ALIAS_DICTIONARY, label: '별칭 사전' },
  { to: PATHS.ADMIN_MASTER, label: 'Master' },
  { to: PATHS.ADMIN_CHANGE_LOG, label: '처리 내역' },
]

/** User2 · 정규화 관리 레이아웃 */
export default function AdminLayout() {
  return (
    <div className="flex min-h-screen">
      <aside className="w-60 shrink-0 border-r border-subtle bg-surface p-4">
        <nav className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'rounded-md px-3 py-2 text-label-nav text-secondary transition-colors',
                  isActive ? 'bg-brand-subtle text-brand' : 'hover:bg-subtle hover:text-primary',
                )
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  )
}
