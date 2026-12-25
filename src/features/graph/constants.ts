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

/** 축소 화면에서 강조 카드를 키우는 한도 (옆 카드와 많이 겹치지 않게 — 줄 배치 라벨 틈도 이만큼 잡음) */
export const FOCUS_SCALE_MAX = 1.15

/** 카드 크기 [가로, 세로] px — Cytoscape 노드 · ELK 배치 · 화면 맞춤이 모두 이 값을 씀 */
export const CARD_SIZE: Record<NodeKind, [number, number]> = {
  person: [176, 50],
  project: [200, 52],
  program: [216, 52],
  client: [172, 48],
  domain: [152, 44],
  skill: [160, 48],
}

/** 기술 카드 좌우 안쪽 여백 + 육각형 모서리 몫 (px) */
const SKILL_CARD_PAD = 52
/** 멀리서 볼 때 이름 글자를 키우는 한도 — 인물 이름과 같음. 기술 카드는 이만큼 커져도 이름 전체가 들어가게 폭을 잡음 */
export const SKILL_NAME_SCALE_MAX = 2

/** 기술 이름 글자 폭 어림 (인물 이름과 같은 18px 기준, 실제보다 조금 넉넉하게) */
function skillTextWidth(name: string) {
  let width = 0
  for (const ch of name) {
    if (ch.charCodeAt(0) > 127) width += 18.5
    else if (/[A-Z0-9]/.test(ch)) width += 13
    else if (ch === ' ') width += 6
    else width += 10.5
  }
  return width
}

/**
 * 노드 실제 카드 크기 [가로, 세로] px
 * 기술(skill) 노드는 이름이 길어도 잘리지 않고 전체가 보이도록 이름 길이에 맞춰 가로 폭을 늘림
 */
export function cardSizeOf(kind: NodeKind, name?: string): [number, number] {
  const base = CARD_SIZE[kind]
  if (kind !== 'skill' || !name) return base
  return [
    Math.max(base[0], Math.ceil(skillTextWidth(name) * SKILL_NAME_SCALE_MAX) + SKILL_CARD_PAD),
    base[1],
  ]
}

/** 열 배치(ELK)에서 위부터 놓는 줄 순서 (2.5D 층과 같은 순서) */
export const COLUMN: Record<NodeKind, number> = {
  domain: 0,
  client: 1,
  program: 2,
  project: 3,
  person: 4,
  skill: 5,
}

export const COLUMN_LABEL: Record<NodeKind, string> = {
  skill: '기술',
  person: '사람',
  project: '프로젝트',
  program: '사업',
  client: '고객사',
  domain: '도메인',
}

/** 참여 선의 역할 이름 (역할이 있으면 역할만, 없으면 fallback). 필터로 끈 역할은 빼고 씀 */
const onlyRoles = (edge: GraphEdge, offRoles: ReadonlySet<string>, fallback: string) => {
  const roles = edgeRoles(edge).filter((role) => !offRoles.has(role))
  return roles.length > 0 ? roles.join(', ') : fallback
}

/** 역할이 있으면 '입사 전 · PM, PL', 없으면 fallback. 필터로 끈 역할은 빼고 씀 */
const withRoles = (
  prefix: string,
  edge: GraphEdge,
  offRoles: ReadonlySet<string>,
  fallback = prefix,
) => {
  const roles = edgeRoles(edge).filter((role) => !offRoles.has(role))
  return roles.length > 0 ? `${prefix} · ${roles.join(', ')}` : fallback
}

/** 사람끼리 협업 선 이름 (줄 배치는 이 짧은 이름일 때만 카드를 좁게 붙임) */
export const WORKED_WITH_LABEL = '협업'

/**
 * 선 위에 쓰는 관계 이름
 * @param offRoles 필터로 끈 역할 — 역할이 여럿인 참여 선은 남은 역할만 (PM, PL 중 PM을 끄면 'PL')
 */
export function relationLabel(edge: GraphEdge, offRoles: ReadonlySet<string> = new Set()) {
  switch (edge.type) {
    case 'PARTICIPATED_IN':
      return onlyRoles(edge, offRoles, '참여')
    case 'PRE_HIRE_SERVED':
      return withRoles('입사 전', edge, offRoles, '입사 전 참여')
    case 'HAS_SKILL':
      // 사람–기술 연결은 항상 보유라 글자 없이 선만 이음
      return ''
    case 'IN_PROGRAM':
      return '사업 단계'
    case 'FOR_CLIENT':
      return '고객사'
    case 'IN_DOMAIN':
      return '도메인'
    case 'WORKED_WITH':
      return WORKED_WITH_LABEL
  }
}

export const LAYOUT_OPTIONS: SegmentedOption<GraphLayout>[] = [
  { value: 'fcose', label: '자유' },
  { value: 'elk', label: '줄' },
  { value: 'layers', label: '2.5D' },
]

/** 비슷한 인재 · 인물 비교에서 경험 종류의 이름 */
const EXPERIENCE_LABELS: Record<string, string> = {
  role: '역할',
  tech: '기술',
  client: '고객사',
  domain: '도메인',
}
export const kindLabel = (kind: string) =>
  Object.hasOwn(EXPERIENCE_LABELS, kind) ? EXPERIENCE_LABELS[kind] : kind
