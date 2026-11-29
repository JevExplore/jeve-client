import { useMemo } from 'react'

import type { QuerySession } from '@/api/query-keys'
import { useAuthStore } from '@/common/stores/auth-store'

/** 지금 로그인 세션 (쿼리 키 앞에 넣음). 계정이 바뀌거나 다시 로그인하면 새 값 */
export function useQuerySession(): QuerySession {
  const accountId = useAuthStore((state) => state.accountId)
  const version = useAuthStore((state) => state.sessionVersion)
  return useMemo(() => ({ accountId, version }), [accountId, version])
}
