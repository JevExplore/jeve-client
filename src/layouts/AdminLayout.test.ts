import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { expect, it, vi } from 'vitest'

import type * as MastersApi from '@/api/masters'
import { createMaster } from '@/api/masters'
import { useAuthStore } from '@/common/stores/auth-store'
import { useCreateMaster } from '@/features/master/hooks/useCreateMaster'

import AdminLayout from './AdminLayout'

vi.mock('@/api/masters', async (original) => ({
  ...(await original<typeof MastersApi>()),
  createMaster: vi.fn(),
}))
vi.mock('@/common/hooks/useDisplayName', () => ({ useDisplayName: () => '관리자' }))
vi.mock('./components/SidebarLayout', async () => ({
  default: (await import('react-router')).Outlet,
}))

it('마스터 저장 중에는 메뉴 이동과 뒤로 가기를 막고 저장 후에는 이동할 수 있다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const client = new QueryClient()
  const root = createRoot(document.createElement('div'))
  let mutation!: ReturnType<typeof useCreateMaster>
  function Master() {
    mutation = useCreateMaster()
    return null
  }
  const router = createMemoryRouter(
    [
      {
        path: '/admin',
        Component: AdminLayout,
        children: [
          { path: 'masters', Component: Master },
          { path: 'review', element: null },
        ],
      },
    ],
    { initialEntries: ['/admin/review', '/admin/masters'] },
  )
  let finish!: (created: MastersApi.MasterCreated) => void
  vi.mocked(createMaster).mockReturnValue(new Promise((resolve) => (finish = resolve)))
  try {
    await act(async () =>
      root.render(
        createElement(QueryClientProvider, { client }, createElement(RouterProvider, { router })),
      ),
    )
    await act(async () => {
      mutation.mutate({
        body: { type: 'tech', name: '새 기술', category: '언어' },
        sessionVersion: useAuthStore.getState().sessionVersion,
      })
    })
    expect(createMaster).toHaveBeenCalledOnce()
    await act(async () => router.navigate('/admin/review'))
    expect(router.state.location.pathname).toBe('/admin/masters')
    await act(async () => router.navigate(-1))
    expect(router.state.location.pathname).toBe('/admin/masters')

    await act(async () => {
      finish({
        type: 'tech',
        code: 'S0001',
        name: '새 기술',
        category: '언어',
        aliasCount: 0,
        changeId: '1',
      })
    })
    await vi.waitFor(() => expect(mutation.isSuccess).toBe(true))
    await act(async () => router.navigate(-1))
    expect(router.state.location.pathname).toBe('/admin/review')
  } finally {
    act(() => root.unmount())
    router.dispose()
    client.clear()
    vi.unstubAllGlobals()
  }
})
