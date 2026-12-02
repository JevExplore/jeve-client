import type { SegmentedOption } from '@/common/components'
import type { GraphLayout } from '@/common/stores/layout-store'

import { edgeRoles, type Criteria, type GraphEdge, type NodeKind } from './types'

/** 결과 머리의 '검색 기준 · …' 글자 */
export const CRITERIA_SUMMARY: Record<Criteria, string> = {
  collab: '실제 협업 (같은 프로젝트)',
  program: '같은 사업 (모든 단계)',
}
/** 카드 종류 — 사람은 결과에 든 사람(result)과 다른 참여자(person)로 나눠 보임 */
export type CardKind = 'result' | NodeKind

export const CARD_KIND_LABEL: Record<CardKind, string> = {
  result: '결과 인물',
  person: '다른 참여자',
  project: '프로젝트',
  program: '사업',
  client: '고객사',
  domain: '도메인',
  skill: '기술',
}

/** 카드 크기 [가로, 세로] px — Cytoscape 노드 · ELK 배치 · 화면 맞춤이 모두 이 값을 씀 */
export const CARD_SIZE: Record<NodeKind, [number, number]> = {
  person: [176, 50],
  project: [200, 52],
  program: [216, 52],
  client: [172, 48],
  domain: [152, 44],
  skill: [140, 38],
}

/** 열 배치(ELK)에서 왼쪽부터 놓는 순서 */
export const COLUMN: Record<NodeKind, number> = {
  skill: 0,
  person: 1,
  project: 2,
  program: 3,
  client: 4,
  domain: 4,
}

export const COLUMN_LABEL: Record<NodeKind, string> = {
  skill: '기술',
  person: '사람',
  project: '프로젝트',
  program: '사업',
  client: '고객사',
  domain: '도메인',
}

/** 역할이 있으면 '참여 · PM, PL', 없으면 fallback. 필터로 끈 역할은 빼고 씀 */
const withRoles = (
  prefix: string,
  edge: GraphEdge,
  offRoles: ReadonlySet<string>,
  fallback = prefix,
) => {
  const roles = edgeRoles(edge).filter((role) => !offRoles.has(role))
  return roles.length > 0 ? `${prefix} · ${roles.join(', ')}` : fallback
}

/**
 * 선 위에 쓰는 관계 이름
 * @param offRoles 필터로 끈 역할 — 역할이 여럿인 참여 선은 남은 역할만 (PM, PL 중 PM을 끄면 '참여 · PL')
 */
export function relationLabel(edge: GraphEdge, offRoles: ReadonlySet<string> = new Set()) {
  switch (edge.type) {
    case 'PARTICIPATED_IN':
      return withRoles('참여', edge, offRoles)
    case 'PRE_HIRE_SERVED':
      return withRoles('입사 전', edge, offRoles, '입사 전 참여')
    case 'HAS_SKILL':
      return '보유'
    case 'IN_PROGRAM':
      return '사업 단계'
    case 'FOR_CLIENT':
      return '고객사'
    case 'IN_DOMAIN':
      return '도메인'
    case 'WORKED_WITH':
      return '협업'
  }
}

export const LAYOUT_OPTIONS: SegmentedOption<GraphLayout>[] = [
  { value: 'fcose', label: '자유' },
  { value: 'elk', label: '열' },
]
