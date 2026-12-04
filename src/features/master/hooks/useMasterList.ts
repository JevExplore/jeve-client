import { keepPreviousData, useQuery } from '@tanstack/react-query'

import type { MasterListParams } from '@/api/masters'
import { masterQueries } from '@/api/query-keys'
import { useQuerySession } from '@/common/hooks/useQuerySession'

/**
 * 마스터 목록 한 페이지 — 서버 조회만 (화면 상태는 useMasterData)
 * 키 · 조회 함수 · 권한 없음 처리 · 오프라인 처리는 masterQueries.list
 */
export function useMasterList(params: MasterListParams, { enabled = true } = {}) {
  const session = useQuerySession()
  return useQuery({
    ...masterQueries.list(session, params),
    enabled,
    // 탭 · 검색어 · 페이지를 바꾸는 동안 앞 결과를 그대로 보여 줌 (표가 비었다 채워지며 깜빡이지 않게)
    placeholderData: keepPreviousData,
  })
}
