import { questionRecordSchema, type QuestionRecord } from '@/features/history/types'

// TODO: 질문 기록 API가 나오면 교체 (Figma User1 / Home 67:76 예시)
export const MOCK_QUESTION_HISTORY: QuestionRecord[] = questionRecordSchema.array().parse([
  {
    id: 'q-sofa-aws',
    title: 'SOFA 사업 함께 한 사람 중 AWS 경험자',
    question: 'SOFA 사업을 함께 한 사람 중 AWS를 써 본 사람',
    pinned: false,
    resultCount: 3,
    askedAt: '2026-11-14T10:20:00+09:00',
  },
  {
    id: 'q-kepla-123',
    title: 'KEPLA 1·2·3차를 모두 수행한 사람',
    question: 'KEPLA 수요 공급 계획 1·2·3차를 모두 수행한 사람',
    pinned: true,
    resultCount: 8,
    askedAt: '2026-11-13T15:05:00+09:00',
  },
  {
    id: 'q-zelva-dba',
    title: 'ZELVA에서 DBA를 맡은 사람',
    question: 'ZELVA 카드 승인 플랫폼에서 DBA를 맡은 사람',
    pinned: false,
    resultCount: 1,
    askedAt: '2026-11-12T09:40:00+09:00',
  },
  {
    id: 'q-tidra-2023',
    title: 'TIDRA 2023 계약 참여자',
    question: 'TIDRA 2023 계약 참여자',
    pinned: false,
    resultCount: 5,
    askedAt: '2026-11-10T17:30:00+09:00',
  },
  {
    id: 'q-nps-review',
    title: '국민연금 급여 심사 1·2단계 수행자',
    question: '국민연금 급여 심사 1·2단계를 수행한 사람',
    pinned: false,
    resultCount: 6,
    askedAt: '2026-11-08T11:15:00+09:00',
  },
])
