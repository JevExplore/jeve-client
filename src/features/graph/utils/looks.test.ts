import { describe, expect, it } from 'vitest'

import { emphasizedIds, type NodeLook } from './looks'

const node = (id: string, look: NodeLook) => ({ id, look })

describe('emphasizedIds', () => {
  it('고르거나 올린 노드가 있으면 흐리지 않은 카드 전부 — 흐린 카드가 없어도', () => {
    // 사람 한 명과 기술 하나뿐이라 올려도 dim이 안 생기는 경우
    const nodes = [node('P', 'normal'), node('S', 'normal')]
    expect([...emphasizedIds(nodes, true)]).toEqual(['P', 'S'])
  })

  it('고르거나 올린 노드가 없으면 필터로 흐린 카드가 있어도 일반 카드는 안 키움', () => {
    const nodes = [node('A', 'normal'), node('B', 'dim'), node('Q', 'hit')]
    expect([...emphasizedIds(nodes, false)]).toEqual(['Q'])
  })

  it('흐린 카드는 키우지 않음', () => {
    const nodes = [node('A', 'sel'), node('B', 'dim'), node('C', 'near')]
    expect([...emphasizedIds(nodes, true)]).toEqual(['A', 'C'])
  })
})
