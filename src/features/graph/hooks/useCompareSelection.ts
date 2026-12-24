import { useCallback, useMemo, useState } from 'react'

/** 비교에 담은 사람 */
export interface ComparedPerson {
  id: string
  name: string
}

/** 한 번에 비교하는 사람 수 (서버가 받는 수와 같음) */
export const COMPARE_MIN = 2
export const COMPARE_MAX = 5

/** 비교할 사람 고르기. 담은 순서가 비교표의 칸 순서 */
export function useCompareSelection() {
  const [people, setPeople] = useState<ComparedPerson[]>([])
  const toggle = useCallback(
    (person: ComparedPerson) =>
      setPeople((prev) => {
        if (prev.some(({ id }) => id === person.id))
          return prev.filter(({ id }) => id !== person.id)
        return prev.length < COMPARE_MAX ? [...prev, person] : prev
      }),
    [],
  )
  const clear = useCallback(() => setPeople([]), [])
  const ids = useMemo(() => new Set(people.map(({ id }) => id)), [people])
  return { people, ids, full: people.length >= COMPARE_MAX, toggle, clear }
}

export type CompareSelection = ReturnType<typeof useCompareSelection>
