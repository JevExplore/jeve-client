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

/** 여러 개 고르는 조건이 같은지 (고른 순서는 안 봄) */
const sameSelection = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value))

/** 두 필터가 같은 조건인지. 필터를 고칠 때마다 새 객체가 생겨서 값으로 비교함 (켰다 끈 필터도 같게) */
export function sameFilters(a: Filters, b: Filters) {
  return (
    a.criteria === b.criteria &&
    a.period.from === b.period.from &&
    a.period.to === b.period.to &&
    sameSelection(a.roles, b.roles) &&
    sameSelection(a.levels, b.levels) &&
    sameSelection(a.clients, b.clients)
  )
}
