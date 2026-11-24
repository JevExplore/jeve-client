import type { ReviewItem } from './types'

/** 같은 원천 행이 유형별로 따로 올라오므로 유형까지 붙여서 구분 */
export const reviewKey = (item: Pick<ReviewItem, 'type' | 'rowCode'>) =>
  `${item.type}:${item.rowCode}`

/** 검색어가 사람 · 코드 · 표기 · 후보 중 하나에 들어 있는지 */
export function matchesQuery(item: ReviewItem, query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [item.person, item.rowCode, item.source, item.summary.meta, item.summary.label]
    .join(' ')
    .toLowerCase()
    .includes(q)
}

/** 프로젝트는 표기 전체에서 후보 하나, 역할 · 기술은 조각마다 후보를 고름 */
export const isPieceMode = (item: ReviewItem) => item.type !== 'project'

/** ① ② ③ … (골라야 할 조각 순서) */
export const pieceMarker = (order: number) => String.fromCharCode(0x2460 + order)
