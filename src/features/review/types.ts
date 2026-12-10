import type { ReviewType } from '@/common/types/review'

/** Jev가 제안한 마스터 후보 하나 */
export interface ReviewCandidate {
  /** 마스터 코드 (예: P0700, S0067). 마스터에 없는 이름이면 비어 있음 */
  code?: string
  label: string
  /** 왜 이 후보인지 (프로젝트 카드에 표시) */
  reason?: string
  /** 0–100 */
  score: number
}

/**
 * 원천 표기를 나눈 조각. 프로젝트는 표기 전체가 한 조각,
 * 역할 · 기술은 쉼표 · 세미콜론으로 나뉜 여러 조각 (사전으로 확정된 조각 + 골라야 할 조각)
 */
export interface ReviewPiece {
  text: string
  /** 사전으로 이미 확정됨 (예: WebLogic (S0112)) */
  confirmed?: string
  /** 확정된 조각의 마스터 코드 (승인할 때 같이 보냄) */
  itemId?: string
  /** 골라야 할 조각의 후보 (확신도 높은 순) */
  candidates?: ReviewCandidate[]
}

export interface ReviewItem {
  /** 원천 행 코드 (예: V0156-009). 같은 행이 유형별로 따로 올라올 수 있음 */
  rowCode: string
  /** 검토 카드 id (결정 보낼 때) */
  taskId: number
  /** 카드를 받았을 때의 결정 버전. 그사이 바뀌었으면 서버가 409 */
  decisionRevision: number
  type: ReviewType
  person: string
  /** 원천 표기 */
  source: string
  /** 표기 아래 회색 설명 (고객사 · 기간 또는 프로젝트명) */
  context: string
  /** 표의 Jev 후보 칸 두 줄 */
  summary: { meta: string; label: string }
  /** 0–100 */
  confidence: number
  /** 검토 대기를 시작한 시각 (ms). 모르면 없음. 대기 일수는 화면이 현재 시각으로 계산 */
  waitingSince?: number
  /** 원천 행 정보 (상세 패널 회색 상자) */
  raw: { label: string; value: string }[]
  /** 원천 행 업무 설명 */
  rawNote?: string
  pieces: ReviewPiece[]
  /** '목록에 없음'에서 마스터를 직접 골라 승인할 수 있음 (역할·기술은 조각마다. 고객사·프로젝트는 프로젝트 이슈가 있거나 입사 전 고객사 카드일 때) */
  pickFromMaster: boolean
  /** 입사 전 이력에서 고객사만 못 정한 카드: 고른 고객사(후보 또는 마스터)를 projectId가 아니라 clientId + preHire로 승인 */
  approvesClient: boolean
}

/**
 * 상세 패널에서 조각마다 고른 값: 후보 코드(또는 이름), 해당 없음, 목록에 없음(작성자에게 수정 요청),
 * 마스터에서 고르기(고르기 창을 여는 선택지라 값으로 남지 않음)
 */
export type PieceChoice = string | 'none' | 'not-listed' | 'pick-master'

/** 수정 요청을 보내 둔 카드 한 줄 (읽기 전용) */
export interface ChangeRequestItem {
  taskId: number
  rowCode: string
  type: ReviewType
  person: string
  /** 원천 표기 */
  source: string
  /** 표기 아래 회색 설명 (고객사 · 기간 또는 프로젝트명) */
  context: string
  /** 수정 요청과 같이 보낸 메모. 없으면 빈 문자열 */
  note: string
  /** 보낸 사람. 모르면 빈 문자열 */
  actor: string
}
