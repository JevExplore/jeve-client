import { describe, expect, it } from 'vitest'

import type { ReplayStep } from '@/api/search'

import type { SearchTurn } from '../stores/search-session-store'
import { historyTree } from './history-tree'

const saved = (step: number, parentStep?: number | null): ReplayStep => ({
  step,
  parentStep,
  question: `질문 ${step}`,
  replayable: true,
})
const turn = (sessionId: string, step?: number, after?: string): SearchTurn => ({
  question: sessionId,
  askedAt: '2026-12-24T00:00:00Z',
  response: { status: 'ready', sessionId },
  step,
  after,
})
/** 줄마다 [번호나 sessionId, 칸, 앞 질문 줄, 갈라졌는지] */
const rows = (steps: ReplayStep[] | undefined, turns: SearchTurn[] = []) =>
  historyTree({ key: 'k', historyId: 'k', steps, turns }).map(
    ({ step, turn: held, depth, parent, branched }) => [
      step ?? held?.response.sessionId,
      depth,
      parent,
      branched,
    ],
  )

describe('historyTree', () => {
  it('갈라진 적이 없으면 물은 순서 그대로고 들여쓰지 않는다', () => {
    const line = [
      [1, 0, null, false],
      [2, 0, 0, false],
      [3, 0, 1, false],
    ]
    expect(rows([saved(1, null), saved(2, 1), saved(3, 2)])).toEqual(line)
    // 앞 단계 번호를 안 주는 서버
    expect(rows([saved(1), saved(2), saved(3)])).toEqual(line)
  })

  it('갈라진 질문은 먼저 이어 물은 쪽이 끝난 뒤에 한 칸 들여서 온다', () => {
    // 1 → 2 → 3, 2 → 6 / 1 → 4 → 5
    const steps = [saved(1, null), saved(2, 1), saved(3, 2), saved(4, 1), saved(5, 4), saved(6, 2)]
    expect(rows(steps)).toEqual([
      [1, 0, null, false],
      [2, 0, 0, false],
      [3, 0, 1, false],
      [6, 1, 1, true],
      [4, 1, 0, true],
      [5, 1, 4, false],
    ])
  })

  it('한 질문에서 여러 번 갈라져도 모두 한 칸만 들여쓴다', () => {
    expect(rows([saved(1, null), saved(2, 1), saved(3, 1), saved(4, 1), saved(5, 4)])).toEqual([
      [1, 0, null, false],
      [2, 0, 0, false],
      [3, 1, 0, true],
      [4, 1, 0, true],
      [5, 1, 3, false],
    ])
  })

  it('이 화면의 결과는 같은 단계 줄에 붙고, 서버 목록에 없는 단계도 줄이 된다', () => {
    const second = turn('s-2', 2, 's-1')
    const third = turn('s-3', 3, 's-1')
    const tree = historyTree({
      key: 'k',
      historyId: 'k',
      steps: [saved(1, null), saved(2, 1)],
      turns: [turn('s-1', 1), second, third],
    })
    expect(tree.map(({ step, parent, turn: held }) => [step, parent, held])).toEqual([
      [1, null, expect.objectContaining({ step: 1 })],
      [2, 0, second],
      [3, 0, third],
    ])
    expect(tree[1].saved).toEqual(saved(2, 1))
  })

  it('기록에 저장되지 않은 결과도 이어 물은 질문 아래에 온다', () => {
    const turns = [turn('s-1', 1), turn('u-1', undefined, 's-1'), turn('u-2', undefined, 'u-1')]
    expect(rows([saved(1, null)], turns)).toEqual([
      [1, 0, null, false],
      ['u-1', 0, 0, false],
      ['u-2', 0, 1, false],
    ])
    // 첫 질문이 저장되지 않아 그다음 질문부터 기록이 생긴 검색
    expect(rows([saved(1, null)], [turn('u-1'), turn('s-1', 1, 'u-1')])).toEqual([
      ['u-1', 0, null, false],
      [1, 0, 0, false],
    ])
  })

  it('앞 단계 번호가 이상하거나 그 단계가 없어도 줄이 빠지지 않는다', () => {
    expect(rows([saved(1, 3), saved(2, 5), saved(3, 3)]).map(([step]) => step)).toEqual([1, 2, 3])
    expect(rows([saved(3, 2), saved(4, 3)])).toEqual([
      [3, 0, null, false],
      [4, 0, 0, false],
    ])
  })

  it('긴 기록도 한 번에 늘어놓는다', () => {
    const steps = Array.from({ length: 5000 }, (_, i) => saved(i + 1, i || null))
    expect(historyTree({ key: 'k', historyId: 'k', steps, turns: [] })).toHaveLength(5000)
  })
})
