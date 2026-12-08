import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import { personDetailSchema } from '@/api/graph-schemas'

import { usePersonDetail } from '../../hooks/usePersonDetail'
import PersonDetailModal from './PersonDetailModal'

vi.mock('../../hooks/usePersonDetail', () => ({ usePersonDetail: vi.fn() }))

it('keeps the selected project history when navigating profile tabs by keyboard', async () => {
  const detail = personDetailSchema.parse({
    id: 'V0001',
    name: '테스트 인물',
    years: 5,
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
    history: [],
  })
  vi.mocked(usePersonDetail).mockReturnValue({ status: 'ready', detail })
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

  try {
    await act(() =>
      root.render(
        createElement(PersonDetailModal, {
          personId: 'V0001',
          businessCode: 'B1',
          onClose: vi.fn(),
        }),
      ),
    )
    const profile = host.querySelector('[aria-label="역량 프로필 상세 탭"]')!
    const [history, skills] = profile.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    const project = host.querySelector('[aria-label="프로젝트 이력"]')!
    const [, allHistory] = project.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    await act(() => allHistory.click())
    expect(allHistory.getAttribute('aria-selected')).toBe('true')

    await act(() => {
      history.focus()
      history.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    })
    expect(document.activeElement).toBe(skills)
    expect(skills.getAttribute('aria-selected')).toBe('true')
    expect(history.getAttribute('aria-controls')).not.toBe(skills.getAttribute('aria-controls'))
    const historyPanel = document.getElementById(history.getAttribute('aria-controls')!)!
    expect(historyPanel.hidden).toBe(true)

    await act(() => {
      skills.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    })
    const awards = profile.querySelectorAll<HTMLButtonElement>('[role="tab"]')[3]
    const awardsPanel = document.getElementById(awards.getAttribute('aria-controls')!)!
    expect(awardsPanel.textContent).toContain('포상 정보를 확인할 수 없어요.')
    expect(awardsPanel.textContent).not.toContain('포상 (0)')

    await act(() => {
      awards.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
    })
    expect(document.activeElement).toBe(history)
    expect(historyPanel.hidden).toBe(false)
    expect(allHistory.getAttribute('aria-selected')).toBe('true')

    vi.mocked(usePersonDetail).mockReturnValue({
      status: 'ready',
      detail: { ...detail, profileAvailable: true },
    })
    await act(() =>
      root.render(
        createElement(PersonDetailModal, {
          personId: 'V0001',
          businessCode: 'B1',
          onClose: vi.fn(),
        }),
      ),
    )
    expect(awardsPanel.textContent).toContain('포상 (0)')
    expect(awardsPanel.textContent).toContain('등록된 포상 이력이 없어요.')
  } finally {
    await act(() => root.unmount())
    host.remove()
    if (showModal) Object.defineProperty(dialogPrototype, 'showModal', showModal)
    else Reflect.deleteProperty(dialogPrototype, 'showModal')
    vi.unstubAllGlobals()
  }
})
