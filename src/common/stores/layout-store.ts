import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface LayoutState {
  /** 사이드바 펼침 여부 (새로고침해도 유지) */
  sidebarOpen: boolean
  toggleSidebar: () => void
}

export const useLayoutStore = create<LayoutState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
    }),
    { name: 'jeve.layout' },
  ),
)
