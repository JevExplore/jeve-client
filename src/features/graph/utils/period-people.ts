import type { PeriodResult, Person } from '../types'

/** 고른 기간의 순서와 추천 이유로 바꿈. 그 기간 결과에 없는 사람은 뒤에 그대로 둠 */
export function inPeriodOrder(
  people: Person[],
  preset: Pick<PeriodResult, 'personIds' | 'notes'> | null,
): Person[] {
  if (!preset) return people
  const { personIds, notes } = preset
  const turns = new Map(personIds.map((id, index) => [id, index]))
  const turn = (id: string) => turns.get(id) ?? personIds.length
  return people
    .map((person) =>
      notes && turns.has(person.id)
        ? { ...person, reasons: notes[person.id]?.reasons, weak: notes[person.id]?.weak }
        : person,
    )
    .toSorted((a, b) => turn(a.id) - turn(b.id))
}
