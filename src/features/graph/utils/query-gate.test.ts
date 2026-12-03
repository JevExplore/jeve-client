import { describe, expect, it } from 'vitest'

import { createQueryGate } from './query-gate'

describe('createQueryGate (그래프 다시 묻기 한 번에 하나)', () => {
  it('기다리는 동안 새 질문을 막고, 답이 오면 풀린다', () => {
    const pending: boolean[] = []
    const gate = createQueryGate((value) => pending.push(value))
    const first = gate.start()
    expect(first).not.toBeNull()
    expect(gate.start()).toBeNull()
    gate.finish(first!)
    expect(gate.start()).not.toBeNull()
    expect(pending).toEqual([true, false, true])
  })

  it('처음으로 · 뒤로 · 노드 누르기처럼 답을 버리면 요청을 취소하고 바로 새로 물을 수 있다', () => {
    const pending: boolean[] = []
    const gate = createQueryGate((value) => pending.push(value))
    const first = gate.start()!
    gate.cancel()
    expect(first.signal.aborted).toBe(true)

    const second = gate.start()
    expect(second).not.toBeNull()
    // 취소된 첫 요청이 늦게 끝나도 두 번째 질문의 잠금을 풀지 않음
    gate.finish(first)
    expect(gate.start()).toBeNull()
    gate.finish(second!)
    expect(pending).toEqual([true, false, true, false])
  })

  it('기다리는 질문이 없으면 취소는 아무것도 안 한다', () => {
    const pending: boolean[] = []
    const gate = createQueryGate((value) => pending.push(value))
    gate.cancel()
    expect(pending).toEqual([])
  })
})
