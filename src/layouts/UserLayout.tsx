import { Outlet } from 'react-router'

/** User1 · 인재 검색 레이아웃 (사이드바: 질문 기록) */
export default function UserLayout() {
  return (
    <div className="flex min-h-screen">
      <aside className="w-64 shrink-0 border-r border-subtle bg-surface">
        {/* features/history 의 사이드바가 들어올 자리 */}
      </aside>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  )
}
