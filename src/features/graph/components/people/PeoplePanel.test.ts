import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Person } from '../../types'
import PeoplePanel from './PeoplePanel'

type Props = Parameters<typeof PeoplePanel>[0]
type Buttons = NonNullable<Props['buttons']>

const people = (count: number): Person[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `V${i}`,
    name: `가상${i}`,
    years: null,
    roles: [],
    phases: '',
    skills: [],
    projectCount: 0,
    colleagueCount: 0,
    reasons: ['PM 12개월, 마지막 2026-01'],
    weak: null,
    busy: null,
  }))

const onRefine = vi.fn<Buttons['onRefine']>()
const buttons = (extra: Partial<Buttons> = {}): Buttons => ({
  orders: [
    { key: 'default', label: '추천순', selected: true },
    { key: 'free', label: '투입 가능한 사람 먼저', selected: false },
    { key: 'name', label: '이름순', selected: false },
  ],
  suggestions: [],
  conditions: [],
  near: [],
  onRefine,
  disabled: false,
  ...extra,
})

describe('PeoplePanel', () => {
  beforeEach(() => vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true))
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  async function show(props: Partial<Props>) {
    const host = document.createElement('div')
    document.body.append(host)
    await act(() =>
      createRoot(host).render(
        createElement(PeoplePanel, {
          people: people(6),
          selectedId: null,
          onOpen: vi.fn(),
          onHover: vi.fn(),
          onUnhover: vi.fn(),
          inPeriod: false,
          onOpenNear: vi.fn(),
          ...props,
        }),
      ),
    )
    const button = (text: string) =>
      [...host.querySelectorAll('button')].find((el) => el.textContent.includes(text))
    return { host, button }
  }

  it('정렬 기준을 누르면 그 순서로 다시 검색하고, 지금 순서는 눌러도 그대로다', async () => {
    const { host, button } = await show({ buttons: buttons() })
    expect(host.textContent).toContain('PM 12개월, 마지막 2026-01')
    await act(() => button('추천순')!.click())
    expect(onRefine).not.toHaveBeenCalled()
    await act(() => button('이름순')!.click())
    await act(() => button('투입 가능한')!.click())
    expect(onRefine.mock.calls).toEqual([
      [{ order: 'name' }, '이름순으로 보기'],
      [{ order: 'free' }, '투입 가능한 사람 먼저 보기'],
    ])
  })

  it('결과가 많으면 좁히는 버튼을 보이고, 기간을 좁혀 보는 중이면 전체 기간 인원은 숨긴다', async () => {
    const suggestions = [{ key: 'tech:S0001', label: 'Java 써 본 사람', total: 4 }]
    const { button } = await show({ buttons: buttons({ suggestions }) })
    expect(button('Java')!.textContent).toBe('Java 써 본 사람4명')
    await act(() => button('Java')!.click())
    expect(onRefine.mock.calls).toEqual([[{ add: 'tech:S0001' }, 'Java 써 본 사람만 보기']])

    const recent = await show({ buttons: buttons({ suggestions }), inPeriod: true })
    expect(recent.button('Java')!.textContent).toBe('Java 써 본 사람')
    // 기간으로 좁혀서 몇 명 안 남았으면 더 좁히는 버튼은 안 보임
    const few = await show({ buttons: buttons({ suggestions }), inPeriod: true, people: people(4) })
    expect(few.button('Java')).toBeUndefined()
  })

  it('결과가 적으면 풀 조건과 조건이 하나만 안 맞는 사람을 보인다', async () => {
    const onOpenNear = vi.fn()
    const near = [{ personId: 'V0101', personName: '나상일', missing: '0.period' }]
    const conditions = [{ key: '0.period', label: '최근 3년', total: 6 }]
    const { button } = await show({
      people: people(2),
      buttons: buttons({ near, conditions }),
      inPeriod: true,
      onOpenNear,
    })
    expect(button('최근 3년')!.textContent).toBe('최근 3년 빼고 보기전체 기간 6명')
    await act(() => button('최근 3년')!.click())
    expect(onRefine.mock.calls).toEqual([[{ remove: '0.period' }, '최근 3년 빼고 보기']])
    await act(() => button('나상일')!.click())
    expect(onOpenNear).toHaveBeenCalledWith(near[0])
  })

  it('그래프에서 고른 대상으로 좁혀 보는 동안은 버튼을 숨기고, 이어 물을 수 없으면 못 누른다', async () => {
    const scoped = await show({
      buttons: buttons(),
      scope: { label: '가상 사업', onClear: vi.fn() },
    })
    expect(scoped.button('이름순')).toBeUndefined()
    const { button } = await show({ buttons: buttons({ disabled: true }) })
    expect(button('이름순')!.disabled).toBe(true)
  })
})
