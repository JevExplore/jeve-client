import { useQuery } from '@tanstack/react-query'

import { meQueries } from '@/api/query-keys'
import { useAuthStore } from '@/common/stores/auth-store'

import { useQuerySession } from './useQuerySession'

/**
 * 로그인한 사람 이름 — GET /api/v1/me 응답을 우선 사용하고, 불러오기 전에는 로그인 응답(store)의 displayName을 보여 줌.
 * 가드 밖(디자인 시스템 화면 등)에서는 fallback 사용
 */
export function useDisplayName(fallback: string) {
  const accessToken = useAuthStore((state) => state.accessToken)
  const storeName = useAuthStore((state) => state.displayName)
  const session = useQuerySession()

  const { data } = useQuery({
    ...meQueries.current(session),
    enabled: Boolean(accessToken),
  })

  return data?.displayName ?? storeName ?? fallback
}
