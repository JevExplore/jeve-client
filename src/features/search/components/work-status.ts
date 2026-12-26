import type { NearPerson, SearchReadyResponse } from '@/api/search'

/**
 * 서버가 주는 지금 하는 일("2027-03까지 투입 예정", 끝을 모르면 "투입 중")에서 끝나는 때만 ("2027-03까지").
 * '투입 예정'은 앞으로 시작할 일에도 쓰는 말이라 화면에서는 '투입 중' 배지와 같이 적음. 하는 일이 없거나 끝을 모르면 null
 */
export const workUntil = (busy: string | null | undefined) =>
  busy && busy !== '투입 중' ? busy.replace(/ 투입 예정$/, '') : null

/**
 * 서버가 이력을 읽고 만든 응답인지. 이력을 못 읽었을 때도 busy가 null로 와서,
 * 이력으로 만드는 정렬 기준 · 추천 이유나 하는 일이 있는 사람이 있을 때만 null을 '투입 가능'으로 봄
 */
export const isHistoryRead = ({ orders, rows, people, near }: SearchReadyResponse) =>
  (orders ?? []).length > 0 ||
  [...(rows ?? []), ...(people ?? []), ...(near ?? [])].some(
    (row: { reasons?: unknown; busy?: unknown }) => Array.isArray(row.reasons) || Boolean(row.busy),
  )

/** 조건이 하나만 안 맞는 사람. 투입 상태를 모르면 busy를 비움 */
export function nearPeopleOf(response: SearchReadyResponse): NearPerson[] {
  const near = response.near ?? []
  return isHistoryRead(response)
    ? near
    : near.map((person) => ({ ...person, busy: person.busy ?? undefined }))
}
