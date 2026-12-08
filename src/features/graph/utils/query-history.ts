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
 * 그래프 결과 인물 요약 — 질문 기록의 지금 보는 검색 단계 줄 ('5명 · 김민수, 이서연, 박지훈 외 2명')
 * 필터로 숨긴 사람을 뺀 이름만 받음. 다 숨겼으면 결과가 없는 게 아니라 필터에 가려진 것
 */
export function summarizePeople(names: readonly string[]) {
  if (names.length === 0) return '0명 · 필터에 모두 가려졌어요'
  const shown = names.slice(0, NAMES_SHOWN)
  const rest = names.length - shown.length
  return `${names.length}명 · ${shown.join(', ')}${rest > 0 ? ` 외 ${rest}명` : ''}`
}
