import type { ReviewItem } from './types'

/**
 * 서버 카드 번호로 구분. 같은 행·유형에 새 카드가 오면 키가 달라져서 패널이 앞 카드에서 고른 값을 안 들고 감
 */
export const reviewKey = (item: Pick<ReviewItem, 'taskId'>) => String(item.taskId)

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
