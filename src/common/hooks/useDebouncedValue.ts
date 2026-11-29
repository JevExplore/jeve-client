import { useEffect, useState } from 'react'

/** 값이 delay(ms) 동안 안 바뀌면 그때 값을 돌려줌. 검색어를 칠 때마다 서버에 묻지 않게 */
export function useDebouncedValue<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
