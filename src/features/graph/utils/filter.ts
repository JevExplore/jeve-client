import type { Filters, Person } from '../types'

/** 역할 · 연차 필터에 맞는 사람만 (비어 있으면 전체) */
function matchesFilters(person: Person, filters: Filters) {
  const roleOk = filters.roles.length === 0 || person.roles.some((r) => filters.roles.includes(r))
  const levelOk =
    filters.levels.length === 0 ||
    filters.levels.some((l) => (l === '전문가' ? person.expert : l === person.level))
  return roleOk && levelOk
}

/** 필터에 맞지 않아 그래프 · 카드에서 숨길 결과 인물 id */
export function hiddenPeople(people: Person[], filters: Filters) {
  return new Set(people.filter((p) => !matchesFilters(p, filters)).map((p) => p.id))
}

/** 걸려 있는 조건 수 (필터 버튼의 숫자) — 검색 기준 · 기간은 늘 걸려 있음 */
export function countActiveFilters(filters: Filters) {
  return (
    2 +
    Number(filters.roles.length > 0) +
    Number(filters.levels.length > 0) +
    Number(filters.clients.length > 0)
  )
}
