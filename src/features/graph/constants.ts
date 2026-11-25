import type { SegmentedOption } from '@/common/components'
import type { GraphLayout } from '@/common/stores/layout-store'

import type { Criteria, GraphEdge, Level, NodeKind, Role } from './types'

export const CRITERIA_OPTIONS: SegmentedOption<Criteria>[] = [
  { value: 'collab', label: '실제 협업' },
  { value: 'contract', label: '같은 계약' },
  { value: 'business', label: '같은 사업' },
]

/** 결과 머리의 '검색 기준 · …' 글자 */
export const CRITERIA_SUMMARY: Record<Criteria, string> = {
  collab: '실제 협업 (같은 프로젝트)',
  contract: '같은 계약 (한 단계)',
  business: '같은 사업 (모든 단계)',
}

/** 필터 패널의 검색 기준 설명 */
export const CRITERIA_HINT: Record<Criteria, string> = {
  collab: '같은 프로젝트에서 실제로 함께 일한 사람을 찾아요.',
  contract: '같은 계약(한 단계)에 참여한 사람을 찾아요.',
  business: '같은 사업의 1·2·3차를 하나로 묶어서 찾아요.',
}

export const ROLE_OPTIONS: Role[] = ['PM', 'PL', '개발자', 'AA', 'BA', '컨설턴트']
export const LEVEL_OPTIONS: Level[] = ['주니어', '미들', '시니어', '전문가']

/** 카드 종류 — 사람은 결과에 든 사람(result)과 다른 참여자(person)로 나눠 보임 */
export type CardKind = 'result' | NodeKind

export const CARD_KIND_LABEL: Record<CardKind, string> = {
  result: '결과 인물',
  person: '다른 참여자',
  project: '프로젝트',
  business: '사업',
  client: '고객사',
  skill: '기술',
}

/** 카드 크기 [가로, 세로] px — Cytoscape 노드 · ELK 배치 · 화면 맞춤이 모두 이 값을 씀 */
export const CARD_SIZE: Record<NodeKind, [number, number]> = {
  person: [176, 50],
  project: [200, 52],
  business: [216, 52],
  client: [172, 48],
  skill: [140, 38],
}

/** 열 배치(ELK)에서 왼쪽부터 놓는 순서 */
export const COLUMN: Record<NodeKind, number> = {
  skill: 0,
  person: 1,
  project: 2,
  business: 3,
  client: 4,
}

export const COLUMN_LABEL: Record<NodeKind, string> = {
  skill: '기술',
  person: '사람',
  project: '프로젝트',
  business: '사업',
  client: '고객사',
}

/** 선 위에 쓰는 관계 이름 */
export function relationLabel(edge: GraphEdge) {
  switch (edge.type) {
    case 'PARTICIPATED':
      return edge.role ? `참여 · ${edge.role}` : '참여'
    case 'HAS_SKILL':
      return '보유'
    case 'PHASE_OF':
      return '사업 단계'
    case 'ORDERED_BY':
      return '발주'
  }
}

export const LAYOUT_OPTIONS: SegmentedOption<GraphLayout>[] = [
  { value: 'fcose', label: '자유' },
  { value: 'elk', label: '열' },
]
