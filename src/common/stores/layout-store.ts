import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** 관계 그래프 배치 — 자유(fcose) · 열(ELK) · 2.5D 다층 평면(layers) */
export type GraphLayout = 'fcose' | 'elk' | 'layers'
/** 평면(Cytoscape)으로 그리는 배치 */
export type FlatGraphLayout = Exclude<GraphLayout, 'layers'>

interface LayoutState {
  /** 사이드바 펼침 여부 (새로고침해도 유지) */
  sidebarOpen: boolean
  toggleSidebar: () => void
  /** 본문 위로 덮는 사이드바(그래프 화면)가 열렸는지 — 화면을 옮기면 닫으므로 저장하지 않음 */
  overlayOpen: boolean
  setOverlayOpen: (open: boolean) => void
  /** 관계 그래프 배치 — 자유(fcose) · 열(ELK) · 2.5D(layers). 마지막에 고른 것을 기억 */
  graphLayout: GraphLayout
  setGraphLayout: (layout: GraphLayout) => void
}

export const useLayoutStore = create<LayoutState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      overlayOpen: false,
      setOverlayOpen: (overlayOpen) => set({ overlayOpen }),
      graphLayout: 'fcose',
      setGraphLayout: (graphLayout) => set({ graphLayout }),
    }),
    {
      name: 'jeve.layout',
      partialize: ({ sidebarOpen, graphLayout }) => ({ sidebarOpen, graphLayout }),
    },
  ),
)
