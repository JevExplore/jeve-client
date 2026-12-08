import type { QueryResult } from '../types'

/** 기록 한 줄에 이름을 몇 명까지 쓸지 (넘으면 '외 N명') */
const NAMES_SHOWN = 3

/** 질문 기록의 후속 질문 요약 — '2명 · 이성진, 김현준', '5명 · 이성진, 김현준, 박성진 외 2명', '0명 · 맞는 사람이 없어요' */
export function summarizeAnswer({ items, graph }: QueryResult) {
  if (items.length === 0) return '0명 · 맞는 사람이 없어요'
  const names = new Map(graph.nodes.map((node) => [node.id, node.name]))
  // 이름은 답 그래프의 노드에서. 없으면 까닭 앞 이름 (예: '이성진 — React 보유')
  const shown = items
    .slice(0, NAMES_SHOWN)
    .map((item) => names.get(item.id) ?? item.label.split(' — ')[0])
  const rest = items.length - shown.length
  return `${items.length}명 · ${shown.join(', ')}${rest > 0 ? ` 외 ${rest}명` : ''}`
}

/**
 * 그래프 결과 명수 — 서버 전체 수보다 결과 인물(오른쪽 목록)이 적으면 '58명 중 5명', 같거나 모르면 '5명'
 * 결과 인물은 근거 그래프에 든 사람만이라 그래프가 잘리면 전체 수보다 적음 (필터는 목록을 줄이지 않음)
 */
export function peopleCount(shown: number, total: number | null) {
  return total !== null && total > shown ? `${total}명 중 ${shown}명` : `${shown}명`
}

/** 그래프 결과 인물 요약 — 질문 기록의 지금 보는 검색 단계 줄 ('58명 중 5명 · 김민수, 이서연, 박지훈 외 2명') */
export function summarizePeople(names: readonly string[], total: number | null) {
  if (names.length === 0 && !total) return '0명 · 맞는 사람이 없어요'
  const shown = names.slice(0, NAMES_SHOWN)
  const rest = names.length - shown.length
  const who = shown.length > 0 ? ` · ${shown.join(', ')}${rest > 0 ? ` 외 ${rest}명` : ''}` : ''
  return `${peopleCount(names.length, total)}${who}`
}
