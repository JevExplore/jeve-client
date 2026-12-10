import { describe, expect, it } from 'vitest'

import type { ReviewCard } from '@/api/reviews'

import { toDecision, toReviewItem, withPicked } from './adapter'

const CLIENT_CANDIDATES = [
  { id: 'C0001', name: 'SK텔레콤', prob: 0.78 },
  { id: 'C0002', name: 'SK하이닉스', prob: 0.1 },
]

function card(overrides: Partial<ReviewCard['card']>): ReviewCard {
  return {
    taskId: 1,
    personId: 'V0001',
    rowId: 'V0001-001',
    sourceRevision: 1,
    decisionRevision: 3,
    branch: 'client_project',
    status: 'open',
    card: {
      confirmed: [],
      issues: [],
      context: { row: { client: 'SKT', projectName: '상담 AI', period: '20210101 - 20210331' } },
      ...overrides,
    },
  }
}

const clientIssue = (candidates = CLIENT_CANDIDATES) => ({
  field: 'client',
  reason: 'LOW_PROB',
  target: 'SKT',
  candidates,
})

describe('고객사만 못 정한 프로젝트 카드', () => {
  it('입사 전 이력이면 고객사 후보로 승인하고 clientId와 preHire를 보낸다', () => {
    const item = toReviewItem(card({ preHire: true, issues: [clientIssue()] }))
    expect(item.approvesClient).toBe(true)
    expect(item.pieces[0].candidates?.map((c) => c.code)).toEqual(['C0001', 'C0002'])
    expect(toDecision(item, { 0: 'C0001' }, false)).toEqual({
      decisionRevision: 3,
      action: 'approve',
      clientId: 'C0001',
      preHire: true,
    })
  })

  it('입사 후 이력이면 고객사만으로는 승인할 수 없어 수정 요청으로 남는다', () => {
    const item = toReviewItem(card({ preHire: false, issues: [clientIssue()] }))
    expect(item.approvesClient).toBe(false)
    expect(item.pieces[0].candidates).toEqual([])
    expect(toDecision(item, { 0: 'C0001' }, false).action).toBe('changes_requested')
  })

  it('입사 전 여부를 모르면(null) 승인하지 않는다', () => {
    const item = toReviewItem(card({ preHire: null, issues: [clientIssue()] }))
    expect(item.approvesClient).toBe(false)
    expect(toDecision(item, {}, false).action).toBe('changes_requested')
  })

  it('입사 전이어도 후보가 없고 고르지 않으면(새 고객사) 수정 요청이다', () => {
    const item = toReviewItem(
      card({ preHire: true, issues: [{ ...clientIssue([]), reason: 'NEW_CLIENT' }] }),
    )
    expect(toDecision(item, {}, false).action).toBe('changes_requested')
  })

  it('새 고객사(NEW_CLIENT)는 jev 후보를 쓰지 않는다', () => {
    const item = toReviewItem(
      card({
        preHire: true,
        issues: [{ ...clientIssue(), reason: 'NEW_CLIENT' }],
      }),
    )
    expect(item.pieces[0].candidates).toEqual([])
    expect(toDecision(item, { 0: 'C0001' }, false).action).toBe('changes_requested')
  })

  it('입사 전 고객사 카드는 마스터에서 고를 수 있다 (새 고객사 포함)', () => {
    const plain = toReviewItem(card({ preHire: true, issues: [clientIssue()] }))
    const fresh = toReviewItem(
      card({ preHire: true, issues: [{ ...clientIssue([]), reason: 'NEW_CLIENT' }] }),
    )
    expect(plain.pickFromMaster).toBe(true)
    expect(fresh.pickFromMaster).toBe(true)
    expect(fresh.approvesClient).toBe(true)
  })

  it('마스터에서 고르거나 새로 만든 고객사로 clientId 승인한다', () => {
    const item = toReviewItem(
      card({ preHire: true, issues: [{ ...clientIssue([]), reason: 'NEW_CLIENT' }] }),
    )
    const picked = withPicked(item, { 0: { code: 'C0061', name: '한빛물류' } })
    expect(toDecision(picked, { 0: 'C0061' }, false)).toEqual({
      decisionRevision: 3,
      action: 'approve',
      clientId: 'C0061',
      preHire: true,
    })
  })

  it('마스터에서 고른 코드가 이미 후보에 있으면 후보를 다시 붙이지 않는다', () => {
    const item = toReviewItem(card({ preHire: true, issues: [clientIssue()] }))
    const picked = withPicked(item, { 0: { code: 'C0001', name: 'SK텔레콤' } })
    expect(picked.pieces[0].candidates?.map((c) => c.code)).toEqual(['C0001', 'C0002'])
  })

  it('입사 후이거나 입사 전 여부를 모르면 마스터에서 고르지 않는다', () => {
    expect(toReviewItem(card({ preHire: false, issues: [clientIssue()] })).pickFromMaster).toBe(
      false,
    )
    expect(toReviewItem(card({ preHire: null, issues: [clientIssue()] })).pickFromMaster).toBe(
      false,
    )
  })

  it('프로젝트명이 공백뿐이면 고객사 표기를 원문으로 쓰고 프로젝트명 줄은 없앤다', () => {
    const item = toReviewItem(
      card({
        preHire: true,
        issues: [clientIssue()],
        context: { row: { projectName: '   ' } },
      }),
    )
    expect(item.source).toBe('SKT')
    expect(item.raw.map((r) => r.label)).not.toContain('프로젝트명')
  })

  it('고객사 표기가 공백뿐이면 이슈의 원문을 쓴다', () => {
    const item = toReviewItem(
      card({
        preHire: true,
        issues: [clientIssue()],
        steps: [{ field: 'client', text: '   ' }],
        context: { row: { client: '  ' } },
      }),
    )
    expect(item.source).toBe('SKT')
    expect(item.raw).toContainEqual({ label: '고객사', value: 'SKT' })
    expect(toDecision(item, { 0: 'not-listed' }, false)).toMatchObject({
      note: "목록에 없는 표기: 'SKT'",
    })
  })

  it('원문 행에 고객사가 없으면 고객사 이슈의 원문을 상세 정보에 보여준다', () => {
    const item = toReviewItem(
      card({
        preHire: true,
        issues: [clientIssue()],
        context: { row: { projectName: '상담 AI' } },
      }),
    )
    expect(item.raw).toContainEqual({ label: '고객사', value: 'SKT' })
    expect(item.pieces[0].text).toBe('SKT')
  })

  it('마스터에서 고르기(창만 엶)는 고른 값으로 보지 않는다', () => {
    const item = toReviewItem(card({ preHire: true, issues: [clientIssue()] }))
    expect(toDecision(item, { 0: 'pick-master' }, false).action).toBe('changes_requested')
  })

  it('후보에 없는 코드를 보내지 않는다', () => {
    const item = toReviewItem(card({ preHire: true, issues: [clientIssue()] }))
    expect(toDecision(item, { 0: 'C9999' }, false).action).toBe('changes_requested')
    expect(toDecision(item, { 0: 'not-listed' }, false).action).toBe('changes_requested')
  })
})

describe('프로젝트 이슈가 있는 카드', () => {
  it('프로젝트 후보를 projectId로 승인한다 (고객사 후보는 섞지 않음)', () => {
    const item = toReviewItem(
      card({
        preHire: false,
        issues: [
          clientIssue(),
          {
            field: 'project',
            reason: 'LOW_PROB',
            target: '상담 AI',
            candidates: [{ id: 'P0001', name: 'SKT 상담 AI', prob: 0.7 }],
          },
        ],
      }),
    )
    expect(item.approvesClient).toBe(false)
    expect(item.pieces[0].candidates?.map((c) => c.code)).toEqual(['P0001'])
    expect(toDecision(item, { 0: 'P0001' }, false)).toEqual({
      decisionRevision: 3,
      action: 'approve',
      projectId: 'P0001',
    })
  })
})
