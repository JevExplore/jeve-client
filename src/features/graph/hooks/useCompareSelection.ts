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
  const [{ people, blocked }, setSelection] = useState<{
    people: ComparedPerson[]
    /** 꽉 찬 뒤에 더 담으려고 함. 빼거나 담으면 지움 */
    blocked: boolean
  }>({ people: [], blocked: false })
  const toggle = useCallback(
    (person: ComparedPerson) =>
      setSelection(({ people: prev }) => {
        const rest = prev.filter(({ id }) => id !== person.id)
        if (rest.length < prev.length) return { people: rest, blocked: false }
        if (prev.length >= COMPARE_MAX) return { people: prev, blocked: true }
        return { people: [...prev, person], blocked: false }
      }),
    [],
  )
  const clear = useCallback(() => setSelection({ people: [], blocked: false }), [])
  const ids = useMemo(() => new Set(people.map(({ id }) => id)), [people])
  return useMemo(
    () => ({ people, ids, full: people.length >= COMPARE_MAX, blocked, toggle, clear }),
    [people, ids, blocked, toggle, clear],
  )
}

export type CompareSelection = ReturnType<typeof useCompareSelection>
