import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { getMasters } from '@/api/masters'
import { useDebouncedValue } from '@/common/hooks/useDebouncedValue'
import { useAuthStore } from '@/common/stores/auth-store'

import { MASTER_TYPES, type MasterType } from '../types'

/** 한 페이지 줄 수 (서버 기본값과 같음) */
export const MASTER_PAGE_SIZE = 50

/** 검색어를 이만큼(ms) 안 치면 서버에 물음 */
const QUERY_DEBOUNCE_MS = 300

/** 서버 검색어 최대 길이 */
const QUERY_MAX = 100

const ZERO_COUNTS = Object.fromEntries(MASTER_TYPES.map((type) => [type, 0])) as Record<
  MasterType,
  number
>

/**
 * 마스터 데이터 — 종류 탭 · 검색 · 페이지를 서버(GET /admin/masters)에 물음 (읽기만)
 * 키에 계정과 로그인 세션을 넣어서 다른 관리자로 바꿔 로그인하면 앞 계정 캐시를 안 씀
 */
export function useMasterData() {
  const accountId = useAuthStore((state) => state.accountId)
  const sessionVersion = useAuthStore((state) => state.sessionVersion)
  const [tab, setTab] = useState<MasterType>('tech')
  const [query, setQuery] = useState('')
  /** 0부터 */
  const [page, setPage] = useState(0)
  const debouncedQuery = useDebouncedValue(query.trim().slice(0, QUERY_MAX), QUERY_DEBOUNCE_MS)

  const result = useQuery({
    queryKey: ['admin', 'masters', accountId, sessionVersion, tab, debouncedQuery, page] as const,
    queryFn: ({ signal }) =>
      getMasters({ type: tab, query: debouncedQuery, page, size: MASTER_PAGE_SIZE }, signal),
    // 탭 · 검색어 · 페이지를 바꾸는 동안 앞 결과를 그대로 보여 줌 (표가 비었다 채워지며 깜빡이지 않게)
    placeholderData: keepPreviousData,
  })

  const data = result.data
  const counts = data
    ? (Object.fromEntries(MASTER_TYPES.map((type) => [type, data.counts[type] ?? 0])) as Record<
        MasterType,
        number
      >)
    : ZERO_COUNTS
  const total = data?.total ?? 0

  return {
    tab,
    setTab: (type: MasterType) => {
      setTab(type)
      setPage(0)
    },
    query,
    setQuery: (value: string) => {
      setQuery(value)
      setPage(0)
    },
    /** 1부터 (Pagination과 같음) */
    page: page + 1,
    setPage: (value: number) => setPage(value - 1),
    totalPages: Math.ceil(total / MASTER_PAGE_SIZE),
    total,
    /** 이 페이지 첫 줄의 순번 (0부터) */
    pageStart: page * MASTER_PAGE_SIZE,
    counts,
    entries: data?.entries ?? [],
    /** 처음 불러오는 중 (앞 결과도 없음) */
    isPending: result.isPending,
    /** 불러오기 실패 */
    isError: result.isError,
    /** 탭 · 검색어 · 페이지를 바꿔서 새로 받는 중 (앞 결과를 보여 주는 동안) */
    isFetching: result.isPlaceholderData,
    retry: () => void result.refetch(),
  }
}
