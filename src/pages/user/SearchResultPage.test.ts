import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { expect, it, vi } from 'vitest'

import { apiClient } from '@/api/client'

import SearchResultPage from './SearchResultPage'

const id = 'a0000000-0000-4000-8000-000000000001'
const steps = [
  { step: 1, question: '예전 질문', replayable: false, resultCount: null, askedAt: null },
  {
    step: 2,
    question: '두 번째 질문',
    replayable: true,
    resultCount: 7,
    askedAt: '2026-12-01T00:00:00Z',
  },
  {
    step: 3,
    question: '마지막 질문',
    replayable: true,
    resultCount: 2,
    askedAt: '2026-12-02T00:00:00Z',
  },
]

function ready(step: number) {
  return {
    isSuccess: true,
    code: 'COMMON200',
    message: 'ok',
    result: {
      status: 'ready',
      historyId: id,
      sessionId: `replay-${step}`,
      shape: { type: 'count' },
      rows: [{ count: steps[step - 1].resultCount }],
      selectedStep: step,
      canFollowUp: step === steps.length,
      questions: steps.slice(0, step).map(({ question }) => question),
      steps,
    },
  }
}

function cannotReplay() {
  return Object.assign(new Error('SEARCH4091'), {
    isAxiosError: true,
    response: {
      status: 409,
      data: {
        isSuccess: false,
        code: 'SEARCH4091',
        result: {
          selectedStep: 3,
          steps: steps.map((step) => (step.step === 3 ? { ...step, replayable: false } : step)),
        },
      },
    },
  })
}

it.each([
  { latestUnavailable: false, outdatedReplica: false },
  { latestUnavailable: true, outdatedReplica: false },
  { latestUnavailable: false, outdatedReplica: true },
])(
  '저장된 앞 단계 선택 (마지막 단계 실패 $latestUnavailable, 이전 서버 응답 $outdatedReplica)',
  async ({ latestUnavailable, outdatedReplica }) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const client = new QueryClient()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const router = createMemoryRouter(
      [{ path: '/search/:questionId', Component: SearchResultPage }],
      {
        initialEntries: [`/search/${id}`],
      },
    )
    const get = vi.spyOn(apiClient, 'get').mockImplementation(async (_path, config) => {
      const params: unknown = config?.params
      const step =
        params && typeof params === 'object' && 'step' in params ? Number(params.step) : undefined
      if (step === undefined && latestUnavailable) throw cannotReplay()
      if (step !== undefined && outdatedReplica) return { data: ready(3) }
      return { data: ready(step ?? 3) }
    })
    const post = vi.spyOn(apiClient, 'post')
    const waitForView = async (assertion: () => void) =>
      vi.waitFor(async () => {
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 0))
        })
        assertion()
      })
    const select = (label: string) =>
      [...container.querySelectorAll('button')].find((button) =>
        button.textContent?.startsWith(label),
      )!
    try {
      await act(async () =>
        root.render(
          createElement(QueryClientProvider, { client }, createElement(RouterProvider, { router })),
        ),
      )
      await waitForView(() => expect(select('2. 두 번째 질문')).toBeDefined())
      expect(select('1. 예전 질문').disabled).toBe(true)
      if (latestUnavailable) expect(select('3. 마지막 질문').disabled).toBe(true)
      await act(async () => select('2. 두 번째 질문').click())
      if (outdatedReplica) {
        await waitForView(() => expect(select('마지막 단계로 돌아가기')).toBeDefined())
        expect(container.querySelector('h1')?.textContent).not.toBe('마지막 질문')
        expect(post).not.toHaveBeenCalled()
        return
      }
      await waitForView(() => {
        expect(container.querySelector('h1')?.textContent).toBe('두 번째 질문')
        expect(
          container.querySelector<HTMLTextAreaElement>(
            'textarea[aria-label="결과에서 이어서 질문하기"]',
          )?.disabled,
        ).toBe(true)
      })
      expect(get).toHaveBeenCalledWith(
        `/search/histories/${id}/result`,
        expect.objectContaining({ params: { step: 2 } }),
      )
      expect(select('2. 두 번째 질문').getAttribute('aria-current')).toBe('true')
      expect(post).not.toHaveBeenCalled()
      if (!latestUnavailable) {
        await act(async () => select('3. 마지막 질문').click())
        await waitForView(() => {
          expect(container.querySelector('h1')?.textContent).toBe('마지막 질문')
          expect(
            container.querySelector<HTMLTextAreaElement>(
              'textarea[aria-label="결과에서 이어서 질문하기"]',
            )?.disabled,
          ).toBe(false)
        })
      }
    } finally {
      act(() => root.unmount())
      router.dispose()
      container.remove()
      client.clear()
      get.mockRestore()
      post.mockRestore()
      vi.unstubAllGlobals()
    }
  },
)
