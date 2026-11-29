import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { useState } from 'react'

import { getMasters, type MasterList } from '@/api/masters'
import { useDebouncedValue } from '@/common/hooks/useDebouncedValue'
import { useAuthStore } from '@/common/stores/auth-store'

import { MASTER_TYPES, type MasterType } from '../types'

/** 한 페이지 줄 수 (서버 기본값과 같음) */
export const MASTER_PAGE_SIZE = 50

/** 검색어를 이만큼(ms) 안 치면 서버에 물음 */
const QUERY_DEBOUNCE_MS = 300

/** 서버 검색어 최대 길이 */
const QUERY_MAX = 100

/**
 * 마스터 데이터 — 종류 탭 · 검색 · 페이지를 서버(GET /admin/masters)에 물음 (읽기만)
 * 키에 계정과 로그인 세션을 넣어서 다른 관리자로 바꿔 로그인하면 앞 계정 캐시를 안 씀
 */
export function useMasterData() {
  const queryClient = useQueryClient()
  const accountId = useAuthStore((state) => state.accountId)
  const sessionVersion = useAuthStore((state) => state.sessionVersion)
  const [tab, setTab] = useState<MasterType>('tech')
  const [query, setQuery] = useState('')
  // 서버 제한(100자)은 UTF-16 단위. 자른 끝에 이모지 반쪽(짝 없는 앞 대리 문자)이 남으면
  // 주소로 바꿀 때 URIError가 나서 지움. 자른 끝에 남은 공백도 지움
  const normalizedQuery = query
    .trim()
    .slice(0, QUERY_MAX)
    .replace(/[\uD800-\uDBFF]$/, '')
    .trimEnd()
  const debouncedQuery = useDebouncedValue(normalizedQuery, QUERY_DEBOUNCE_MS)

  // 페이지는 어떤 탭 · 검색어에서 고른 건지와 같이 둠. 탭이나 서버에 보낼 검색어가 바뀌면 첫 페이지
  // (검색어를 치는 0.3초 사이에 앞 목록의 페이지 버튼을 눌러도 새 검색이 그 페이지부터 시작하지 않게)
  const [picked, setPicked] = useState({ tab, query: debouncedQuery, page: 0 })
  const filtersChanged = picked.tab !== tab || picked.query !== debouncedQuery
  // 바뀐 걸 본 그 렌더에서 저장값도 첫 페이지로 맞춤. 다른 탭에 갔다 돌아왔을 때 예전 페이지가 다시 열리지 않게
  if (filtersChanged) setPicked({ tab, query: debouncedQuery, page: 0 })
  /** 0부터 */
  const page = filtersChanged ? 0 : picked.page

  /** 이 계정 · 로그인 세션의 마스터 캐시 전체 */
  const scope = ['admin', 'masters', accountId, sessionVersion] as const

  const result = useQuery({
    queryKey: [...scope, tab, debouncedQuery, page] as const,
    /**
     * 권한이 없으면(401 갱신 실패, 403) 오류 대신 null로 저장 (검토 대기 목록과 같은 방식).
     * 받아 둔 다른 탭 · 페이지 목록도 지워서, 다른 탭으로 가도 예전 목록이 다시 보이지 않게
     */
    queryFn: async ({ signal }): Promise<MasterList | null> => {
      try {
        return await getMasters(
          { type: tab, query: debouncedQuery, page, size: MASTER_PAGE_SIZE },
          signal,
        )
      } catch (error) {
        const status = isAxiosError(error) ? error.response?.status : undefined
        if (status !== 401 && status !== 403) throw error
        queryClient.removeQueries({ queryKey: scope, type: 'inactive' })
        return null
      }
    },
    // 탭 · 검색어 · 페이지를 바꾸는 동안 앞 결과를 그대로 보여 줌 (표가 비었다 채워지며 깜빡이지 않게)
    placeholderData: keepPreviousData,
    // 오프라인이면 기다리며 멈추지 않고 바로 실패 (다시 불러오기 버튼이 나오게)
    networkMode: 'always',
  })

  const data = result.data
  // 아직 받은 적 없거나 실패하거나 권한이 없으면 탭 숫자를 안 보임 (0으로 보이면 데이터가 없는 것처럼 읽힘)
  const counts = data
    ? (Object.fromEntries(MASTER_TYPES.map((type) => [type, data.counts[type] ?? 0])) as Record<
        MasterType,
        number
      >)
    : null
  const total = data?.total ?? 0
  // 범위 · 현재 페이지는 지금 보이는 응답 기준 (다음 페이지를 받는 동안 앞 행에 새 범위가 붙지 않게)
  const shownPage = data?.page ?? page
  const shownSize = data?.size ?? MASTER_PAGE_SIZE
  const totalPages = Math.ceil(total / shownSize)

  // 보던 사이 건수가 줄어 지금 페이지가 범위를 벗어나면 마지막 페이지로 (빈 페이지에 갇히지 않게)
  const lastPage = Math.max(0, totalPages - 1)
  if (data && !result.isPlaceholderData && page > lastPage) {
    setPicked({ tab, query: debouncedQuery, page: lastPage })
  }

  return {
    tab,
    setTab,
    query,
    setQuery,
    /** 1부터 (Pagination과 같음) */
    page: shownPage + 1,
    setPage: (value: number) => setPicked({ tab, query: debouncedQuery, page: value - 1 }),
    totalPages,
    total,
    /** 이 페이지 첫 줄의 순번 (0부터) */
    pageStart: shownPage * shownSize,
    /** 탭 숫자. 아직 없거나 실패하거나 권한이 없으면 null */
    counts,
    entries: data?.entries ?? [],
    /** 처음 불러오는 중 (앞 결과도 없음) */
    isPending: result.isPending,
    /** 불러오기 실패 */
    isError: result.isError,
    /** 접근 권한 없음 (401 갱신 실패, 403) */
    isDenied: data === null,
    /** 검색어를 치는 중이거나, 탭 · 검색어 · 페이지를 바꿔서 새로 받는 중 (앞 결과를 흐리게) */
    isFetching: normalizedQuery !== debouncedQuery || result.isPlaceholderData,
    /** 다시 불러오는 중 (실패 안내의 버튼을 막을 때) */
    isRetrying: result.isFetching,
    // 진행 중인 요청을 취소하고 새로 보내지 않음 (연타해도 앞 요청이 끝날 때까지 기다리게)
    retry: () => void result.refetch({ cancelRefetch: false }),
  }
}
