import { useCallback } from 'react'

import { useAuthStore } from '@/common/stores/auth-store'

/** 관리자 계정 id (서버가 보낸 사람으로 JWT sub를 넣음) */
const ACCOUNT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * 보낸 사람(actor)을 화면에 보일 이름으로. 표 칸과 검색이 같이 씀.
 * 목록 응답에 이름이 없어서 내 계정이면 내 이름, 다른 계정 id면 '다른 관리자'.
 * 서버가 이름을 주면(계정 id 모양이 아니면) 그대로 씀
 */
export function useActorLabel() {
  const accountId = useAuthStore((state) => state.accountId)
  const displayName = useAuthStore((state) => state.displayName)
  return useCallback(
    (actor: string) => {
      if (!actor) return ''
      if (actor === accountId) return displayName || '나'
      return ACCOUNT_ID.test(actor) ? '다른 관리자' : actor
    },
    [accountId, displayName],
  )
}
