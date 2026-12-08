import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { expect, it, vi } from 'vitest'

import { apiClient } from '@/api/client'
import { getQuerySession, historyQueries } from '@/api/query-keys'
import { useSearchSessionStore } from '@/features/search'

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
      status: 'ready' as const,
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
  { latestUnavailable: true, outdatedReplica: false, staleLocal: true },
  { latestUnavailable: false, outdatedReplica: true },
  { latestUnavailable: false, outdatedReplica: false, advancedDuringReplay: true },
  { latestUnavailable: false, outdatedReplica: false, staleLocal: true },
  { latestUnavailable: false, outdatedReplica: false, staleLocal: true, latestFetchFails: true },
])(
  '저장된 앞 단계 선택 (마지막 단계 실패 $latestUnavailable, 이전 서버 응답 $outdatedReplica, 오래된 로컬 $staleLocal, 최신 조회 재시도 $latestFetchFails, 재현 중 새 단계 $advancedDuringReplay)',
  async ({
    latestUnavailable,
    outdatedReplica,
    staleLocal,
    latestFetchFails,
    advancedDuringReplay,
  }) => {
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
    const last = staleLocal || advancedDuringReplay ? 4 : 3
    const otherTabStep = {
      step: 4,
      question: '다른 탭의 네 번째 질문',
      resultCount: 5,
      replayable: !latestUnavailable,
      askedAt: '2026-12-03T00:00:00Z',
    }
    const remoteSteps = last === 4 ? [...steps, otherTabStep] : steps
    if (staleLocal) {
      const local = ready(3).result
      client.setQueryData(historyQueries.result(getQuerySession(), id).queryKey, local)
      useSearchSessionStore.setState({
        sessions: {
          [id]: {
            key: id,
            historyId: id,
            earlierQuestions: local.questions.slice(0, 2),
            earlierSteps: steps.slice(0, 2),
            turns: [
              {
                askedAt: steps[2].askedAt!,
                question:
                  latestFetchFails || latestUnavailable
                    ? '저장되지 않은 로컬 결과'
                    : steps[2].question,
                response: {
                  ...local,
                  historyId: latestFetchFails || latestUnavailable ? undefined : id,
                  shape: { type: 'count' },
                },
              },
            ],
          },
        },
      })
    }
    let failNextLatestFetch = latestFetchFails
    let advanceAfterFirstReplay = advancedDuringReplay
    let finishFirstRefresh!: () => void
    const firstRefresh = new Promise<void>((resolve) => {
      finishFirstRefresh = resolve
    })
    const get = vi.spyOn(apiClient, 'get').mockImplementation(async (_path, config) => {
      const params: unknown = config?.params
      const step =
        params && typeof params === 'object' && 'step' in params ? Number(params.step) : undefined
      if (step === undefined && failNextLatestFetch) {
        failNextLatestFetch = false
        await firstRefresh
        throw new Error('network offline')
      }
      if (step === undefined && latestUnavailable) throw cannotReplay()
      if (step !== undefined && outdatedReplica) return { data: ready(3) }
      const selected = step ?? (advanceAfterFirstReplay ? 3 : last)
      advanceAfterFirstReplay = false
      const base = ready(Math.min(selected, 3))
      return {
        data: {
          ...base,
          result: {
            ...base.result,
            sessionId: `replay-${selected}`,
            selectedStep: selected,
            steps: remoteSteps,
            canFollowUp: selected === last,
            questions: remoteSteps.slice(0, selected).map(({ question }) => question),
          },
        },
      }
    })
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: ready(3) })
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
      if (advancedDuringReplay) {
        await waitForView(() => {
          expect(select('4. 다른 탭의 네 번째 질문')).toBeDefined()
          expect(select('3. 마지막 질문').getAttribute('aria-current')).toBe('true')
          expect(
            container.querySelector<HTMLTextAreaElement>(
              'textarea[aria-label="결과에서 이어서 질문하기"]',
            )?.disabled,
          ).toBe(true)
        })
        await act(async () => select('4. 다른 탭의 네 번째 질문').click())
        await waitForView(() => {
          expect(container.querySelector('h1')?.textContent).toBe('다른 탭의 네 번째 질문')
          expect(
            container.querySelector<HTMLTextAreaElement>(
              'textarea[aria-label="결과에서 이어서 질문하기"]',
            )?.disabled,
          ).toBe(false)
        })
        expect(get).toHaveBeenCalledTimes(2)
        return
      }
      expect(select('1. 예전 질문').disabled).toBe(true)
      if (latestUnavailable && !staleLocal) expect(select('3. 마지막 질문').disabled).toBe(true)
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
      if (latestUnavailable && !staleLocal) expect(select('3. 마지막 질문').disabled).toBe(true)
      if (latestUnavailable && staleLocal) {
        expect(select('4. 다른 탭의 네 번째 질문').disabled).toBe(true)
        expect(select('이 탭의 이전 결과 보기')).toBeDefined()
        const reads = get.mock.calls.length
        await act(async () => select('이 탭의 이전 결과 보기').click())
        expect(container.querySelector('h1')?.textContent).toBe('저장되지 않은 로컬 결과')
        expect(
          container.querySelector<HTMLTextAreaElement>(
            'textarea[aria-label="결과에서 이어서 질문하기"]',
          )?.disabled,
        ).toBe(true)
        expect(get).toHaveBeenCalledTimes(reads)
        return
      }
      if (!latestUnavailable) {
        const latestLabel = remoteSteps[last - 1].question
        await act(async () => select(`${last}. ${latestLabel}`).click())
        if (latestFetchFails) {
          await waitForView(() =>
            expect(container.textContent).toContain('저장된 검색 결과를 불러오고 있어요'),
          )
          expect(useSearchSessionStore.getState().sessions[id]?.turns.at(-1)?.question).toBe(
            '저장되지 않은 로컬 결과',
          )
          await act(async () => finishFirstRefresh())
          await waitForView(() => expect(select('다시 불러오기')).toBeDefined())
          expect(useSearchSessionStore.getState().sessions[id]?.turns.at(-1)?.question).toBe(
            '저장되지 않은 로컬 결과',
          )
          const reads = get.mock.calls.length
          await act(async () => select('이 탭의 이전 결과 보기').click())
          expect(container.querySelector('h1')?.textContent).toBe('저장되지 않은 로컬 결과')
          expect(
            container.querySelector<HTMLTextAreaElement>(
              'textarea[aria-label="결과에서 이어서 질문하기"]',
            )?.disabled,
          ).toBe(true)
          expect(get).toHaveBeenCalledTimes(reads)
          await act(async () => select('저장된 최신 결과 다시 불러오기').click())
        }
        await waitForView(() => {
          expect(container.querySelector('h1')?.textContent).toBe(latestLabel)
          expect(
            container.querySelector<HTMLTextAreaElement>(
              'textarea[aria-label="결과에서 이어서 질문하기"]',
            )?.disabled,
          ).toBe(false)
        })
      }
      if (staleLocal) {
        const input = container.querySelector<HTMLTextAreaElement>(
          'textarea[aria-label="결과에서 이어서 질문하기"]',
        )!
        act(() => {
          Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
            input,
            '새 꼬리 질문',
          )
          input.dispatchEvent(new Event('input', { bubbles: true }))
        })
        await act(async () => input.form!.requestSubmit())
        await waitForView(() => {
          expect(post).toHaveBeenCalledWith(
            '/search/questions',
            { question: '새 꼬리 질문', previousSessionId: 'replay-4' },
            expect.anything(),
          )
          const saved = useSearchSessionStore.getState().sessions[id]
          expect(saved?.earlierQuestions).toEqual(steps.map(({ question }) => question))
          expect(saved?.turns.map(({ question }) => question)).toEqual([
            '다른 탭의 네 번째 질문',
            '새 꼬리 질문',
          ])
        })
      }
    } finally {
      act(() => root.unmount())
      finishFirstRefresh()
      router.dispose()
      container.remove()
      client.clear()
      useSearchSessionStore.setState({ sessions: {} })
      get.mockRestore()
      post.mockRestore()
      vi.unstubAllGlobals()
    }
  },
)
