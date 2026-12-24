import { act, createElement, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Person } from '../../types'
import type { CanvasNode } from '../../utils/looks'
import type { NodeActionHandlers } from './NodeActions'
import ResultGraphCanvas from './ResultGraphCanvas'

interface CanvasProps {
  onNodeTap: (id: string, shift?: boolean) => void
  nodeActions: NodeActionHandlers | null
  renderTooltip: (id: string) => ReactNode
}
const canvas = vi.hoisted(() => ({ props: null as unknown }))
vi.mock('./GraphCanvas', () => ({
  default: (props: CanvasProps) => {
    canvas.props = props
    return null
  },
}))
const props = () => canvas.props as CanvasProps

const personNode = (id: string, extra: Partial<CanvasNode> = {}) =>
  ({
    id,
    name: `이름 ${id}`,
    kind: 'person',
    attrs: {
      startYm: null,
      hireYm: null,
      careerYears: 7,
      projectCount: 3,
      colleagueCount: 2,
      topSkills: [{ id: 'S0001', name: 'Java' }],
    },
    card: 'person',
    look: 'normal',
    ...extra,
  }) as CanvasNode

const listed: Person = {
  id: 'V0001',
  name: '이름 V0001',
  years: 7,
  roles: ['PM'],
  phases: '',
  skills: [],
  projectCount: 3,
  colleagueCount: 2,
}
const nodes = [
  personNode('V0001'),
  // 펼쳐서 찾은 사람 — 결과 인물(people)에는 없음
  personNode('V0002'),
  personNode('C1', {
    cluster: { hubId: 'P1', hubName: 'P1', memberIds: ['V0003'], memberNames: [] },
  } as unknown as Partial<CanvasNode>),
  { ...personNode('P1'), kind: 'project', card: 'project' } as unknown as CanvasNode,
]

describe('ResultGraphCanvas 상세보기', () => {
  let host: HTMLDivElement
  let root: ReturnType<typeof createRoot>
  const openDetail = vi.fn()
  const tap = vi.fn()
  const collapse = vi.fn()
  const onCompare = vi.fn()
  /** 비교에 담은 사람 */
  let comparedIds: string[] = []

  const render = (selectedId: string | null, canCollapse = false) =>
    act(() =>
      root.render(
        createElement(ResultGraphCanvas, {
          explorer: {
            nodes,
            edges: [],
            selectedId,
            hoveredNodeId: null,
            focusIds: [],
            fitKey: 0,
            resetKey: 0,
            tap,
            select: vi.fn(),
            canCollapse,
            collapse,
          },
          hover: { hoveredId: null, hover: vi.fn(), unhover: vi.fn() },
          mode: 'fcose',
          tidyKey: 0,
          people: [listed],
          shownCount: 1,
          businessName: '',
          onOpenDetail: openDetail,
          compared: {
            people: comparedIds.map((id) => ({ id, name: id })),
            ids: new Set(comparedIds),
            full: comparedIds.length >= 5,
            toggle: vi.fn(),
            clear: vi.fn(),
          },
          onCompare,
        }),
      ),
    )

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })
  afterEach(async () => {
    await act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
    comparedIds = []
  })

  it('결과에 없는 펼친 사람도 버튼이나 두 번째 누르기로 상세를 연다', async () => {
    await render('V0002')
    act(() => props().nodeActions?.onOpenDetail?.())
    expect(openDetail).toHaveBeenLastCalledWith('V0002')

    openDetail.mockClear()
    await act(() => props().onNodeTap('V0002'))
    expect(tap).toHaveBeenCalledTimes(1)
    expect(openDetail).not.toHaveBeenCalled()
    await act(() => props().onNodeTap('V0002'))
    expect(tap).toHaveBeenCalledTimes(1)
    expect(openDetail).toHaveBeenCalledWith('V0002')
  })

  it('Shift를 누르고 사람을 누르면 고르지 않고 비교에 담고, 다른 카드는 평소처럼 고른다', async () => {
    await render(null)
    await act(() => props().onNodeTap('V0002', true))
    expect(onCompare).toHaveBeenCalledWith({ id: 'V0002', name: '이름 V0002' })
    expect(tap).not.toHaveBeenCalled()
    for (const id of ['P1', 'C1']) await act(() => props().onNodeTap(id, true))
    expect(tap.mock.calls.map(([id]) => id)).toEqual(['P1', 'C1'])
    expect(onCompare).toHaveBeenCalledTimes(1)
  })

  it('고른 사람 아래 버튼으로도 비교에 담고 빼고, 다섯 명이 차면 더 담는 버튼은 없다', async () => {
    await render('V0002')
    expect(props().nodeActions?.compare?.added).toBe(false)
    act(() => props().nodeActions?.compare?.onToggle())
    expect(onCompare).toHaveBeenCalledWith({ id: 'V0002', name: '이름 V0002' })
    comparedIds = ['V0002', 'A', 'B', 'C', 'D']
    await render('V0002')
    expect(props().nodeActions?.compare?.added).toBe(true)
    await render('V0001')
    expect(props().nodeActions?.compare).toBeUndefined()
    expect(props().nodeActions?.onOpenDetail).toBeDefined()
  })

  it('사람이 아니거나 묶음 카드면 상세보기가 없고, 접기는 펼친 것이 있을 때만 나온다', async () => {
    await render(null)
    expect(props().nodeActions).toBeNull()
    await render('P1')
    expect(props().nodeActions).toBeNull()
    await render('C1')
    expect(props().nodeActions).toBeNull()
    await render('P1', true)
    expect(props().nodeActions?.onOpenDetail).toBeUndefined()
    act(() => props().nodeActions?.onCollapse?.())
    expect(collapse).toHaveBeenCalledTimes(1)
  })

  it('펼친 사람도 그래프 노드 정보로 말풍선을 띄우고, 묶음 카드에는 안 띄운다', async () => {
    await render(null)
    await act(() => root.render(props().renderTooltip('V0002')))
    expect(host.textContent).toContain('이름 V0002')
    expect(host.textContent).toContain('경력 7년')
    expect(host.textContent).toContain('Java')
    expect(props().renderTooltip('C1')).toBeFalsy()
    expect(props().renderTooltip('P1')).toBeFalsy()
  })
})
