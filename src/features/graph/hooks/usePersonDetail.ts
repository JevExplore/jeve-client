import { useEffect, useState } from 'react'

import { getPersonDetail } from '../api/graph-api'
import type { PersonDetail } from '../types'

type Loaded = { key: string; detail: PersonDetail } | { key: string; error: true }

export type PersonDetailState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; detail: PersonDetail }

/**
 * 고른 인물의 상세를 불러옴
 * - 다른 사람(또는 다른 사업)으로 바뀌면 늦게 온 앞 응답은 버림
 * - 열 때마다 새로 불러옴. 직전에 연 사람을 다시 열면 받아 둔 내용을 먼저 보여 줌 (한 명만 기억)
 * - 실패는 닫으면 잊음 (다시 열면 '불러오는 중'부터)
 * TODO: 인물 API가 나오면 서버 상태 캐시(예: TanStack Query)로 바꿀지 검토
 * @param id 상세를 볼 사람 (null이면 닫힌 상태)
 */
export function usePersonDetail(id: string | null, businessCode: string): PersonDetailState {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const key = id && `${id}|${businessCode}`

  // 닫히면 실패 기록을 지움 — 그리는 중에 상태를 맞추는 React 권장 방식 (effect 없이)
  if (!key && loaded && 'error' in loaded) setLoaded(null)

  useEffect(() => {
    if (!id) return
    const requested = `${id}|${businessCode}`
    let current = true
    getPersonDetail(id, businessCode).then(
      (detail) => {
        if (current) setLoaded({ key: requested, detail })
      },
      (error: unknown) => {
        // 스키마가 안 맞거나 서버 오류일 때 원인을 남김 (화면에는 짧은 안내만)
        if (import.meta.env.DEV) console.error('인물 상세를 불러오지 못했어요', error)
        if (current) setLoaded({ key: requested, error: true })
      },
    )
    return () => {
      current = false
    }
  }, [id, businessCode])

  if (!key) return { status: 'idle' }
  // 지금 사람의 응답이 아직 안 왔으면 불러오는 중 (앞사람 내용을 잠깐이라도 보이지 않게)
  if (loaded?.key !== key) return { status: 'loading' }
  return 'error' in loaded ? { status: 'error' } : { status: 'ready', detail: loaded.detail }
}
