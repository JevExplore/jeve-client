import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { comparePeople, type CompareCell, type PeopleComparison } from '@/api/graph'

import ComparePeopleDialog from './ComparePeopleDialog'

vi.mock(import('@/api/graph'), async (original) => ({
  ...(await original()),
  comparePeople: vi.fn(),
}))

const cell = (extra: Partial<CompareCell>): CompareCell => ({
  months: 12,
  ongoing: false,
  last: null,
  level: null,
  ...extra,
})
const comparison: PeopleComparison = {
  people: [
    { personId: 'V1', name: '가상일', busy: '2027-03까지 투입 예정', projects: 12 },
    { personId: 'V2', name: '가상이', busy: null, projects: 3 },
    { personId: 'V3', name: '가상삼', busy: null, projects: 1 },
  ],
  together: [
    { people: ['V1', 'V2'], months: 8, total: 4, projects: ['주문', '정산', '예약'] },
    { people: ['V1', 'V3'], months: 0, total: 1, projects: ['주문'] },
    { people: ['V2', 'V3'], months: null, total: 1, projects: ['주문'] },
  ],
  kinds: [
    {
      kind: 'tech',
      total: 20,
      rows: [
        {
          name: 'Java',
          cells: [
            cell({ last: '2026-03', level: '상' }),
            cell({ months: null, level: '중' }),
            cell({ months: 3, ongoing: true }),
          ],
        },
        { name: 'Kafka', cells: [null, cell({}), null] },
      ],
    },
    { kind: 'client', total: 0, rows: [] },
  ],
}

describe('ComparePeopleDialog', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    // jsdom에는 showModal이 없음
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
    }
  })
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  async function show(open = true) {
    const host = document.createElement('div')
    document.body.append(host)
    const onOpenDetail = vi.fn()
    await act(() =>
      createRoot(host).render(
        createElement(
          QueryClientProvider,
          { client: new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } }) },
          createElement(ComparePeopleDialog, {
            open,
            people: comparison.people.map(({ personId, name }) => ({ id: personId, name })),
            onClose: vi.fn(),
            onOpenDetail,
          }),
        ),
      ),
    )
    await act(() => new Promise((resolve) => setTimeout(resolve)))
    const rows = () =>
      [...host.querySelectorAll('tbody tr')].map((row) =>
        [...row.children].map((el) => el.textContent),
      )
    return { host, rows, onOpenDetail }
  }

  it('사람마다 개월 수와 마지막 시기, 숙련도를 한 줄에 보여 준다', async () => {
    vi.mocked(comparePeople).mockResolvedValue(comparison)
    const { host, rows, onOpenDetail } = await show()
    expect(vi.mocked(comparePeople).mock.calls[0][0]).toEqual(['V1', 'V2', 'V3'])
    const heads = [...host.querySelectorAll('thead th')].map((el) => el.textContent)
    expect(heads).toEqual([
      '가상일사내 프로젝트 12개투입 중2027-03까지',
      '가상이사내 프로젝트 3개투입 가능',
      '가상삼사내 프로젝트 1개투입 가능',
    ])
    expect(rows()).toEqual([
      ['기술20개 중 2개'],
      ['Java', '12개월숙련도 상마지막 2026-03', '보유숙련도 중', '3개월진행 중'],
      ['Kafka', '–없음', '12개월', '–없음'],
    ])
    const together = [...host.querySelectorAll('section li')].map((el) => el.textContent)
    expect(together).toEqual([
      '가상일 · 가상이8개월주문, 정산, 예약 외 1개',
      '가상일 · 가상삼같은 프로젝트, 다른 시기주문',
      '가상이 · 가상삼같은 프로젝트, 겹친 기간은 모름주문',
    ])
    act(() => host.querySelector<HTMLElement>('[aria-label="가상이 상세보기"]')!.click())
    expect(onOpenDetail).toHaveBeenCalledWith({ id: 'V2', name: '가상이' })
  })

  it('같이 일한 적이 없으면 그렇다고 적는다', async () => {
    vi.mocked(comparePeople).mockResolvedValue({ ...comparison, together: [] })
    const { host } = await show()
    expect(host.textContent).toContain('같은 프로젝트에 참여한 적이 없는 사람들이에요.')
  })

  it('닫혀 있으면 부르지 않고, 못 불러오면 다시 불러올 수 있다', async () => {
    await show(false)
    expect(comparePeople).not.toHaveBeenCalled()
    vi.mocked(comparePeople).mockRejectedValue(new Error('offline'))
    const { host } = await show()
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(host.textContent).toContain('비교표를 불러오지 못했어요.')
    vi.mocked(comparePeople).mockResolvedValue(comparison)
    const retry = [...host.querySelectorAll('button')].find(
      (el) => el.textContent === '다시 불러오기',
    )
    await act(() => retry!.click())
    await act(() => new Promise((resolve) => setTimeout(resolve)))
    expect(host.querySelector('table')).not.toBeNull()
  })
})
