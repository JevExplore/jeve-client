import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, it, vi } from 'vitest'

import { getSimilarPeople } from '@/api/graph'
import type * as GraphApi from '@/api/graph'
import { personDetailSchema } from '@/api/graph-schemas'

import { useCompareSelection } from '../../hooks/useCompareSelection'
import { usePersonDetail } from '../../hooks/usePersonDetail'
import type { PersonDetail } from '../../types'
import PersonDetailModal from './PersonDetailModal'

vi.mock('../../hooks/usePersonDetail', () => ({ usePersonDetail: vi.fn() }))
vi.mock('@/api/graph', async (original) => ({
  ...(await original<typeof GraphApi>()),
  getSimilarPeople: vi.fn(),
}))

let measureProfile: () => void

beforeEach(() => {
  vi.mocked(getSimilarPeople).mockReset().mockResolvedValue([])
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(measure: () => void) {
        measureProfile = measure
      }

      observe = vi.fn()
      disconnect = vi.fn()
    },
  )
})

it('shows the full history and a fixed profile card while keeping profile tabs keyboard accessible', async () => {
  const detail = personDetailSchema.parse({
    id: 'V0001',
    name: '테스트 인물',
    team: '플랫폼개발팀',
    job: '개발자',
    grade: 'Master',
    topUsedSkills: ['React', 'Kafka'],
    primaryDomain: { name: '유통/물류/서비스', projectCount: 10 },
    years: 5,
    startYear: '2020-01-02',
    axStartYear: '2021-03-04',
    clients: [],
    skills: ['Java'],
    businessProjects: [
      {
        id: 'P1',
        code: 'P1',
        name: '사업 프로젝트',
        period: null,
        role: '',
        skills: [],
        sourceName: null,
      },
    ],
    history: [
      {
        id: 'P2',
        code: 'P2',
        name: '전체 이력 프로젝트',
        period: { from: '2024-01', to: '2024-12' },
        role: 'PM',
        skills: ['Java'],
        sourceName: '원천 기업명',
      },
    ],
  })
  vi.mocked(usePersonDetail).mockReturnValue({ status: 'loading' })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const dialogPrototype = HTMLDialogElement.prototype
  const showModal = Object.getOwnPropertyDescriptor(dialogPrototype, 'showModal')
  Object.defineProperty(dialogPrototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)

  const client = new QueryClient()
  const renderModal = () =>
    root.render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(PersonDetailModal, {
          personId: 'V0001',
          businessCode: 'B1',
          onClose: vi.fn(),
        }),
      ),
    )

  try {
    await act(renderModal)
    const close = host.querySelector('button[aria-label="닫기"]')!
    expect(document.activeElement).toBe(close)
    vi.mocked(usePersonDetail).mockReturnValue({ status: 'ready', detail })
    await act(renderModal)
    expect(host.querySelector('button[aria-label="닫기"]')).toBe(close)
    expect(document.activeElement).toBe(close)
    expect(host.querySelector('dialog')?.textContent).toContain('프로필 상세정보')
    const summaryTitle = [...host.querySelectorAll('h3')].find(
      (heading) => heading.textContent === '프로필 요약',
    )!
    const summary = summaryTitle.closest('section')!
    expect(summary.textContent).toBe('프로필 요약아직 표시할 요약이 없어요.')
    const callout = summary.parentElement!
    const identity = callout.previousElementSibling!
    expect(identity.textContent).toContain('테스트 인물')
    expect(identity.textContent).toContain('V0001')
    expect(identity.textContent).toContain('2021.03.04 (총 경력 5년)')
    expect(identity.textContent).toContain('현재 부서플랫폼개발팀')
    expect(identity.textContent?.match(/플랫폼개발팀/g)).toHaveLength(1)
    expect(identity.textContent).toContain('개발자, 직무등급 Master')
    expect(identity.textContent).not.toContain('경력기산일')
    expect(callout.textContent).not.toContain('테스트 인물')
    expect(callout.textContent?.trim().startsWith('주요 기술')).toBe(true)
    expect(summary.previousElementSibling?.textContent).toContain('유통/물류/서비스 10건')
    expect(
      [...summary.previousElementSibling!.querySelectorAll('[aria-label="주요 기술"] li')].map(
        (skill) => skill.textContent,
      ),
    ).toEqual(['React', 'Kafka'])

    const profile = host.querySelector('[aria-label="프로필 상세정보 탭"]')!
    const scrollRegion = host.querySelector('[aria-label="프로필 상세 내용"]')!
    expect(scrollRegion.classList.contains('overflow-y-auto')).toBe(true)
    expect(scrollRegion.contains(summary)).toBe(false)
    expect(scrollRegion.contains(profile)).toBe(false)

    const [history, skills, certs] = profile.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    const project = host.querySelector('[aria-label="전체 프로젝트 이력"]')!
    expect(project.textContent).toContain('전체 이력 프로젝트')
    expect(project.textContent).toContain('2024')
    expect(project.textContent).not.toContain('원천 표기')
    expect(project.textContent).not.toContain('원천 기업명')
    expect(host.textContent).not.toContain('사업 프로젝트')
    expect(host.querySelectorAll('[role="tab"]')).toHaveLength(5)

    scrollRegion.scrollTop = 180
    await act(() => {
      history.focus()
      history.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    })
    expect(scrollRegion.scrollTop).toBe(0)
    expect(document.activeElement).toBe(skills)
    expect(skills.getAttribute('aria-selected')).toBe('true')
    expect(history.getAttribute('aria-controls')).not.toBe(skills.getAttribute('aria-controls'))
    const historyPanel = document.getElementById(history.getAttribute('aria-controls')!)!
    expect(historyPanel.hidden).toBe(true)

    const [awards, similar] = [
      ...profile.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    ].slice(3)
    expect(getSimilarPeople).not.toHaveBeenCalled()
    await act(() => {
      skills.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    })
    expect(document.activeElement).toBe(similar)
    await act(() => {
      similar.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    })
    expect(document.activeElement).toBe(awards)
    const awardsPanel = document.getElementById(awards.getAttribute('aria-controls')!)!
    expect(awardsPanel.textContent).toContain('포상 정보를 확인할 수 없어요.')
    expect(awardsPanel.textContent).not.toContain('포상 (0)')

    await act(() => {
      awards.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
    })
    expect(document.activeElement).toBe(history)
    expect(historyPanel.hidden).toBe(false)
    expect(historyPanel.textContent).toContain('전체 이력 프로젝트')

    const expertActivities = '  **전문활동 제목**\n\n- 현업 사례 공유  '
    const summarized: PersonDetail = {
      ...detail,
      expertActivities,
      profileAvailable: true,
      summary: '첫 번째 요약\n두 번째 요약\n세 번째 요약',
    }
    // 키 없이 규칙으로 만든 요약은 AI라고 적지 않음. 만든 방법을 안 주던 서버의 요약은 모두 AI
    const madeBy = summary.querySelector('h3')!.parentElement!
    for (const [summarySource, label] of [
      ['rule', '이력 기반 자동 요약입니다'],
      ['ai', 'AI가 자동으로 생성한 요약입니다'],
      [null, 'AI가 자동으로 생성한 요약입니다'],
    ] as const) {
      vi.mocked(usePersonDetail).mockReturnValue({
        status: 'ready',
        detail: { ...summarized, summarySource },
      })
      await act(renderModal)
      expect(madeBy.textContent).toBe(`프로필 요약${label}`)
    }
    expect([...summary.querySelectorAll('li')].map((li) => li.textContent)).toEqual([
      '첫 번째 요약',
      '두 번째 요약',
      '세 번째 요약',
    ])
    expect(awardsPanel.textContent).toContain('포상 (0)')
    expect(awardsPanel.textContent).toContain('등록된 포상 이력이 없어요.')

    await act(() => certs.click())
    const certsPanel = document.getElementById(certs.getAttribute('aria-controls')!)!
    const activities = [...certsPanel.querySelectorAll('section')].find(
      (section) => section.querySelector('h3')?.textContent === '전문활동',
    )!
    expect(activities.querySelector('p')?.textContent).toBe(expertActivities)
    expect(activities.querySelector('ul')).toBeNull()

    const tabsWrapper = scrollRegion.parentElement!
    const content = tabsWrapper.parentElement!
    const contentHeight = vi.spyOn(content, 'clientHeight', 'get').mockReturnValue(220)
    const cardHeight = vi
      .spyOn(content.firstElementChild as HTMLElement, 'offsetHeight', 'get')
      .mockReturnValue(155)
    const tabListHeight = vi
      .spyOn(profile as HTMLElement, 'offsetHeight', 'get')
      .mockReturnValue(52)
    const tabsRegionBounds = vi
      .spyOn(tabsWrapper, 'getBoundingClientRect')
      .mockImplementation(() => new DOMRect(0, 155 - content.scrollTop))

    try {
      await act(() => measureProfile())
      expect(content.contains(summary)).toBe(true)
      expect(content.contains(close)).toBe(false)
      expect(content.classList.contains('overflow-y-auto')).toBe(true)
      expect(scrollRegion.classList.contains('overflow-y-auto')).toBe(false)
      expect(profile.classList.contains('sticky')).toBe(true)
      expect(certs.getAttribute('aria-selected')).toBe('true')

      content.scrollTop = 600
      await act(() => history.click())
      expect(content.scrollTop).toBe(155)
      expect(history.getAttribute('aria-selected')).toBe('true')

      content.scrollTop = 500
      await act(() => {
        history.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      })
      expect(content.scrollTop).toBe(155)
      expect(document.activeElement).toBe(skills)

      content.scrollTop = 300
      await act(() => skills.click())
      expect(content.scrollTop).toBe(300)

      content.scrollTop = 50
      await act(() => certs.click())
      expect(content.scrollTop).toBe(50)

      contentHeight.mockReturnValue(450)
      await act(() => measureProfile())
      expect(content.classList.contains('overflow-y-auto')).toBe(false)
      expect(scrollRegion.classList.contains('overflow-y-auto')).toBe(true)
      expect(profile.classList.contains('sticky')).toBe(false)
    } finally {
      contentHeight.mockRestore()
      cardHeight.mockRestore()
      tabListHeight.mockRestore()
      tabsRegionBounds.mockRestore()
    }
  } finally {
    await act(() => root.unmount())
    host.remove()
    if (showModal) Object.defineProperty(dialogPrototype, 'showModal', showModal)
    else Reflect.deleteProperty(dialogPrototype, 'showModal')
    vi.unstubAllGlobals()
  }
})

it('shows total career alongside the hire date even if the date is missing', async () => {
  const base = personDetailSchema.parse({
    id: 'V0002',
    name: '날짜 없음 인물',
    years: 5,
    startYear: null,
    axStartYear: null,
    clients: [],
    skills: [],
    businessProjects: [],
    history: [],
  })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const dialogPrototype = HTMLDialogElement.prototype
  const showModal = Object.getOwnPropertyDescriptor(dialogPrototype, 'showModal')
  Object.defineProperty(dialogPrototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)

  const readDates = () =>
    Object.fromEntries(
      [...host.querySelectorAll('dl > div')].map((row) => [
        row.querySelector('dt')?.textContent,
        row.querySelector('dd')?.textContent,
      ]),
    )

  try {
    vi.mocked(usePersonDetail).mockReturnValue({ status: 'ready', detail: base })
    await act(() =>
      root.render(
        createElement(PersonDetailModal, {
          personId: 'V0002',
          businessCode: '',
          onClose: vi.fn(),
        }),
      ),
    )
    expect(readDates()).toEqual({ 입사일: '— (총 경력 5년)' })

    vi.mocked(usePersonDetail).mockReturnValue({
      status: 'ready',
      detail: { ...base, years: null },
    })
    await act(() =>
      root.render(
        createElement(PersonDetailModal, {
          personId: 'V0002',
          businessCode: '',
          onClose: vi.fn(),
        }),
      ),
    )
    expect(readDates()).toEqual({ 입사일: '—' })

    vi.mocked(usePersonDetail).mockReturnValue({
      status: 'ready',
      detail: { ...base, axStartYear: '2020-01-02', years: 0 },
    })
    await act(() =>
      root.render(
        createElement(PersonDetailModal, {
          personId: 'V0002',
          businessCode: '',
          onClose: vi.fn(),
        }),
      ),
    )
    expect(readDates()).toEqual({ 입사일: '2020.01.02 (총 경력 0년)' })
  } finally {
    await act(() => root.unmount())
    host.remove()
    if (showModal) Object.defineProperty(dialogPrototype, 'showModal', showModal)
    else Reflect.deleteProperty(dialogPrototype, 'showModal')
    vi.unstubAllGlobals()
  }
})

it("'비슷한 인재' 탭을 열 때만 불러오고, 누르면 그 사람 상세로 갔다가 돌아온다", async () => {
  const names: Record<string, string> = { V0001: '가상일', V0002: '가상이', V0003: '가상삼' }
  vi.mocked(usePersonDetail).mockImplementation((id) =>
    id
      ? {
          status: 'ready',
          detail: personDetailSchema.parse({
            id,
            name: names[id],
            years: null,
            startYear: null,
            clients: [],
            skills: [],
            businessProjects: [],
            history: [],
          }),
        }
      : { status: 'idle' },
  )
  vi.mocked(getSimilarPeople).mockResolvedValueOnce([
    {
      personId: 'V0002',
      name: '가상이',
      inResult: true,
      busy: '2027-03까지 투입 예정',
      overlap: [
        { kind: 'role', names: ['PM'] },
        { kind: 'tech', names: ['Java', 'Spring Boot'] },
      ],
    },
  ])
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const dialogPrototype = HTMLDialogElement.prototype
  const showModal = Object.getOwnPropertyDescriptor(dialogPrototype, 'showModal')
  Object.defineProperty(dialogPrototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  const render = (personId: string) =>
    act(() =>
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(PersonDetailModal, {
            personId,
            businessCode: '',
            resultPeople: ['V0001', 'V0002'],
            onClose: vi.fn(),
          }),
        ),
      ),
    )
  const settle = () => act(() => new Promise((resolve) => setTimeout(resolve)))
  const title = () => host.querySelector('h2')!.textContent
  const button = (text: string) =>
    [...host.querySelectorAll('button')].find((el) => el.textContent.includes(text))!
  const selectedTab = () => host.querySelector('[role=tab][aria-selected=true]')!.textContent

  try {
    await render('V0001')
    expect(getSimilarPeople).not.toHaveBeenCalled()
    await act(() => button('비슷한 인재').click())
    await settle()
    expect(vi.mocked(getSimilarPeople).mock.calls[0].slice(0, 2)).toEqual([
      'V0001',
      ['V0001', 'V0002'],
    ])
    const row = host.querySelector('ul[aria-label="비슷한 인재"] button')!
    for (const text of ['가상이', '검색 결과', '2027-03까지 투입 예정', '역할PM'])
      expect(row.textContent).toContain(text)
    expect(row.textContent).toContain('기술Java, Spring Boot')

    // 그 사람 상세는 경력부터, 돌아오면 보던 탭부터. 누른 버튼이 사라져도 포커스는 창 안에 있음
    button('가상이').focus()
    await act(() => button('가상이').click())
    expect([title(), selectedTab()]).toEqual(['가상이', '경력 및 이력'])
    expect(document.activeElement).toBe(host.querySelector('button[aria-label="닫기"]'))
    await act(() => button('가상일 상세로 돌아가기').click())
    expect([title(), selectedTab()]).toEqual(['가상일', '비슷한 인재'])
    expect(button('돌아가기')).toBeUndefined()
    expect(getSimilarPeople).toHaveBeenCalledTimes(1)

    // 두 번 이어 열면 한 사람씩 돌아옴. 가상이의 비슷한 인재는 처음에 못 불러와서 다시 불러옴
    await act(() => button('가상이').click())
    vi.mocked(getSimilarPeople)
      .mockRejectedValueOnce(new Error('502'))
      .mockRejectedValueOnce(new Error('502'))
      .mockResolvedValueOnce([
        { personId: 'V0003', name: '가상삼', inResult: false, busy: null, overlap: [] },
      ])
    await act(() => button('비슷한 인재').click())
    await act(() =>
      vi.waitFor(() => expect(host.textContent).toContain('비슷한 인재를 불러오지 못했어요.')),
    )
    await act(() => button('다시 불러오기').click())
    await settle()
    await act(() => button('가상삼').click())
    expect(title()).toBe('가상삼')
    await act(() => button('가상이 상세로 돌아가기').click())
    expect([title(), selectedTab()]).toEqual(['가상이', '비슷한 인재'])
    await act(() => button('가상일 상세로 돌아가기').click())
    expect([title(), selectedTab()]).toEqual(['가상일', '비슷한 인재'])

    // 다른 사람으로 열면 처음부터
    await act(() => button('가상이').click())
    await render('V0003')
    expect([title(), selectedTab()]).toEqual(['가상삼', '경력 및 이력'])
    expect(button('돌아가기')).toBeUndefined()
  } finally {
    await act(() => root.unmount())
    host.remove()
    if (showModal) Object.defineProperty(dialogPrototype, 'showModal', showModal)
    else Reflect.deleteProperty(dialogPrototype, 'showModal')
    vi.unstubAllGlobals()
  }
})

const person = (id: string) =>
  personDetailSchema.parse({
    id,
    name: `가상${id}`,
    years: null,
    startYear: null,
    clients: [],
    skills: [],
    businessProjects: [],
    history: [],
  })

it('창을 닫지 않고 옆 사람으로 옮기고 비교에 담는다', async () => {
  vi.mocked(usePersonDetail).mockImplementation((id) =>
    id ? { status: 'ready', detail: person(id) } : { status: 'idle' },
  )
  vi.mocked(getSimilarPeople).mockResolvedValue([
    { personId: 'V9', name: '가상V9', inResult: false, busy: null, overlap: [] },
  ])
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const dialogPrototype = HTMLDialogElement.prototype
  const showModal = Object.getOwnPropertyDescriptor(dialogPrototype, 'showModal')
  Object.defineProperty(dialogPrototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const order = ['V1', 'V2', 'V3']
  function Opened() {
    const [index, setIndex] = useState(0)
    const compared = useCompareSelection()
    return createElement(PersonDetailModal, {
      personId: order[index],
      businessCode: '',
      position: { index, total: order.length, onMove: (step) => setIndex(index + step) },
      compared,
      onClose: vi.fn(),
    })
  }
  const title = () => host.querySelector('h2')!.textContent
  const selectedTab = () => host.querySelector('[role=tab][aria-selected=true]')!.textContent
  const button = (text: string) =>
    [...host.querySelectorAll('button')].find((el) => el.textContent.includes(text))!
  const next = () => host.querySelector<HTMLElement>('button[aria-label="다음 인물"]')
  const press = (key: string, target: Element = document.body, init: KeyboardEventInit = {}) =>
    act(
      () =>
        void target.dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
        ),
    )

  try {
    await act(() =>
      root.render(
        createElement(QueryClientProvider, { client: new QueryClient() }, createElement(Opened)),
      ),
    )
    // 보던 탭은 옮겨도 그대로
    await act(() => button('보유 기술').click())
    await act(() => next()!.click())
    expect([title(), selectedTab()]).toEqual(['가상V2', '보유 기술 및 주요 고객사'])
    await press('ArrowRight')
    expect(title()).toBe('가상V3')
    // 끝에서는 그대로고, 누르던 버튼에 포커스가 남음
    next()!.focus()
    await act(() => next()!.click())
    await press('ArrowRight')
    expect(title()).toBe('가상V3')
    expect(document.activeElement).toBe(next())
    // 브라우저 뒤로 가기(Alt+←)와 탭 위 화살표는 사람을 옮기지 않음
    await press('ArrowLeft', document.body, { altKey: true })
    await press('ArrowLeft', host.querySelector('[role=tab][aria-selected=true]')!)
    expect([title(), selectedTab()]).toEqual(['가상V3', '경력 및 이력'])

    await act(() => button('비교에 담기').click())
    expect(button('비교에서 빼기')).toBeDefined()
    await press('ArrowLeft')
    expect(title()).toBe('가상V2')
    expect(button('비교에 담기')).toBeDefined()

    // 비슷한 인재로 이어 연 사람은 목록 자리가 없음. 비교에는 담을 수 있음
    await act(() => button('비슷한 인재').click())
    await act(() => vi.waitFor(() => expect(button('가상V9')).toBeDefined()))
    await act(() => button('가상V9').click())
    expect(next()).toBeNull()
    await press('ArrowRight')
    expect(title()).toBe('가상V9')
    await act(() => button('비교에 담기').click())
    expect(button('비교에서 빼기')).toBeDefined()
  } finally {
    await act(() => root.unmount())
    host.remove()
    if (showModal) Object.defineProperty(dialogPrototype, 'showModal', showModal)
    else Reflect.deleteProperty(dialogPrototype, 'showModal')
    vi.unstubAllGlobals()
  }
})
