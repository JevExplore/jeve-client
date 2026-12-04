import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from '@/api/client'
import { decideReview, getReviews } from '@/api/reviews'

import { toDecision, toReviewItem } from './adapter'

vi.mock('@/api/client', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }))

/**
 * jeve-server GET /admin/reviews 응답 한 건 (jev 카드를 키만 camelCase로 바꾼 것).
 * dev 실데이터의 고객사만 못 정한 카드에서 키 구성만 따옴 (값은 지어낸 것)
 * - 고객사·프로젝트 카드의 context.row에는 client·projectName이 없음 (역할·기술 카드에만 있음)
 * - 고객사 원천 표기는 steps[field=client].text, 입사 전 여부는 card.preHire
 */
function clientOnlyCard(preHire: boolean) {
  return {
    taskId: 101,
    personId: 'V0001',
    personName: '홍길동',
    rowId: 'V0001-003',
    sourceRevision: 2,
    decisionRevision: 1,
    branch: 'client_project',
    status: 'open',
    card: {
      calls: 2,
      clientId: null,
      context: {
        person: { jobProfile: [{ job: '개발', skillset: '백엔드' }] },
        row: {
          achievement: '상담 내역 요약 기능 개발',
          customerCoverage: '-',
          domain: '통신',
          period: '2019.03 - 2020.02',
          role: '개발',
          tech: 'Java',
        },
      },
      domainId: null,
      durationMonths: null,
      isReviewNeeded: true,
      issues: [
        {
          candidates: [
            { id: 'C0001', name: 'SK텔레콤', prob: 0.62 },
            { id: 'C0002', name: 'SK브로드밴드', prob: 0.21 },
          ],
          field: 'client',
          reason: 'LOW_PROB',
          reasonText: '고객사 후보의 확신도가 낮아요',
          signals: { '목록에 없음': 0.1, '판단 불가': 0.07 },
          target: 'SKT',
        },
      ],
      newClient: null,
      periodEnd: '2020-02-29',
      periodEndType: 'date',
      periodStart: '2019-03-01',
      preHire,
      programId: null,
      projectId: null,
      rowId: 'V0001-003',
      steps: [{ field: 'client', path: 'llm', text: 'SKT' }],
      trace: { model: 'test', promptVersion: 'v1', time: '2026-12-01T09:00:00+09:00' },
      via: {},
    },
    lastDecision: null,
  }
}

const listResponse = (...reviews: unknown[]) => ({
  data: { isSuccess: true, code: 'COMMON200', message: '성공', result: { reviews } },
})

describe('서버 응답 → 검토 카드 → 결정 (고객사만 못 정한 카드)', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset()
    vi.mocked(apiClient.post).mockReset()
  })

  it('입사 전 카드는 응답의 preHire를 그대로 읽어 clientId와 preHire로 승인을 보낸다', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(listResponse(clientOnlyCard(true)))
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { isSuccess: true, code: 'COMMON200', message: '성공', result: {} },
    })

    const [review] = await getReviews('open')
    const item = toReviewItem(review)
    // 원천 프로젝트명이 없는 카드라 고객사 표기가 원문
    expect(item.source).toBe('SKT')
    expect(item.raw).toContainEqual({ label: '고객사', value: 'SKT' })
    expect(item.raw.map((r) => r.label)).not.toContain('프로젝트명')
    expect(item.approvesClient).toBe(true)

    const decision = toDecision(item, { 0: 'C0001' }, false)
    expect(decision).toEqual({
      decisionRevision: 1,
      action: 'approve',
      clientId: 'C0001',
      preHire: true,
    })

    await decideReview(item.taskId, decision)
    expect(apiClient.post).toHaveBeenCalledWith(
      '/admin/reviews/101/decision',
      { decisionRevision: 1, action: 'approve', clientId: 'C0001', preHire: true },
      expect.anything(),
    )
  })

  it('입사 후 카드는 고객사 후보로 승인하지 않고 고객사 표기로 수정 요청을 만든다', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(listResponse(clientOnlyCard(false)))

    const [review] = await getReviews('open')
    const item = toReviewItem(review)
    expect(item.approvesClient).toBe(false)
    expect(toDecision(item, { 0: 'C0001' }, false)).toEqual({
      decisionRevision: 1,
      action: 'changes_requested',
      note: "목록에 없는 표기: 'SKT'",
    })
  })

  it('preHire가 null이거나 없어도 목록은 열리고 승인은 수정 요청으로 간다', async () => {
    const withNull = {
      ...clientOnlyCard(true),
      card: { ...clientOnlyCard(true).card, preHire: null },
    }
    const { preHire: _omitted, ...withoutPreHire } = clientOnlyCard(true).card
    vi.mocked(apiClient.get).mockResolvedValue(
      listResponse(withNull, { ...clientOnlyCard(true), taskId: 102, card: withoutPreHire }),
    )

    const reviews = await getReviews('open')
    expect(reviews).toHaveLength(2)
    for (const review of reviews) {
      const item = toReviewItem(review)
      expect(item.approvesClient).toBe(false)
      expect(toDecision(item, { 0: 'C0001' }, false).action).toBe('changes_requested')
    }
  })

  it('preHire가 불리언이 아니면 목록을 받을 때 오류로 드러난다', async () => {
    const wrong = {
      ...clientOnlyCard(true),
      card: { ...clientOnlyCard(true).card, preHire: 'true' },
    }
    vi.mocked(apiClient.get).mockResolvedValue(listResponse(wrong))

    await expect(getReviews('open')).rejects.toThrow()
  })
})
