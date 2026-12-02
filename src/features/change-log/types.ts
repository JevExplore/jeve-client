import type { BadgeTone } from '@/common/components'
import type { ReviewType } from '@/common/types/review'

/** 어디서 바뀐 기록인지 — 처리 내역 탭 */
export type ChangeSource = 'review' | 'alias' | 'master'

/** 처리 결과 */
export type ChangeAction = 'approve' | 'add' | 'edit' | 'deactivate' | 'block' | 'delete' | 'revert'

export const CHANGE_ACTION_LABEL: Record<ChangeAction, string> = {
  approve: '승인',
  add: '추가',
  edit: '수정',
  deactivate: '끔',
  block: '막힘',
  delete: '삭제',
  revert: '되돌림',
}

/** 처리 칩 색 — 승인 초록 · 추가 네이비 · 수정 노랑 · 끔 회색 · 막힘 빨강 · 삭제 빨강 · 되돌림 회색 */
export const CHANGE_ACTION_TONE: Record<ChangeAction, BadgeTone> = {
  approve: 'success',
  add: 'info',
  edit: 'warning',
  deactivate: 'neutral',
  block: 'danger',
  delete: 'danger',
  revert: 'neutral',
}

/** 변경 전 · 후 카드 하나 */
export interface ChangeCode {
  code?: string
  label: string
  note: string
}

export interface ChangeLogEntry {
  id: string
  /** 16:42 */
  time: string
  /** 11월 15일 */
  date: string
  type: ReviewType
  source: ChangeSource
  action: ChangeAction
  /** 내용 첫 줄 앞 회색 말 (예: 별칭 추가). 검토 승인은 없음 */
  prefix?: string
  /** 내용 첫 줄 — 원천 표기나 별칭 · 코드 */
  target: string
  /** 내용 둘째 줄 (예: → P0700 …) */
  result: string
  /** 둘째 줄 끝 꼬리표 (예: 0.3.1 배포 예정, 4행 저장) */
  tag?: { label: string; tone: BadgeTone }
  actor: string
  /** 상세 패널 */
  detail: {
    /** 원문 상자 제목 (원천 표기 · 별칭 · 마스터 항목) */
    sourceLabel: string
    before?: ChangeCode
    after: ChangeCode[]
    info: { label: string; value: string }[]
    /** 되돌리면 어떻게 되는지 (없으면 되돌릴 수 없음) */
    revertNote?: string
  }
}
