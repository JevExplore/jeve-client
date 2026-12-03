import { useEffect, useState } from 'react'
import { isCancel } from 'axios'

import { getPersonDetail } from '../api/graph-api'
import type { Person, PersonDetail } from '../types'

type Loaded = { key: string; detail: PersonDetail } | { key: string; error: true }

export type PersonDetailState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; detail: PersonDetail }

/**
 * 고른 인물의 상세를 불러옴
 * - 다른 사람(또는 다른 사업)으로 바뀌면 진행 중 요청을 취소하고 늦게 온 앞 응답은 버림
 * - 실패는 닫으면 잊음 (다시 열면 '불러오는 중'부터)
 */
export function usePersonDetail(
  id: string | null,
  businessCode: string,
  person?: Pick<Person, 'name' | 'years'>,
): PersonDetailState {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const key = id && `${id}|${businessCode}`
  const personName = person?.name
  const personYears = person?.years ?? null

  if (!key && loaded && 'error' in loaded) setLoaded(null)

  useEffect(() => {
    if (!id) return
    const requested = `${id}|${businessCode}`
    const controller = new AbortController()
    let current = true
    getPersonDetail(
      id,
      {
        businessCode: businessCode || undefined,
        person: personName ? { name: personName, years: personYears } : undefined,
      },
      controller.signal,
    ).then(
      (detail) => {
        if (current) setLoaded({ key: requested, detail })
      },
      (error: unknown) => {
        if (isCancel(error) || controller.signal.aborted) return
        if (current) setLoaded({ key: requested, error: true })
      },
    )
    return () => {
      current = false
      controller.abort()
    }
  }, [id, businessCode, personName, personYears])

  if (!key) return { status: 'idle' }
  if (loaded?.key !== key) return { status: 'loading' }
  return 'error' in loaded ? { status: 'error' } : { status: 'ready', detail: loaded.detail }
}
