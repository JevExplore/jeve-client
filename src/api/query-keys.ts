import {
  hashKey,
  infiniteQueryOptions,
  queryOptions,
  type QueryClient,
} from '@tanstack/react-query'
import { CanceledError, isAxiosError, isCancel } from 'axios'

import { useAuthStore } from '@/common/stores/auth-store'
import type { QuestionRecord } from '@/features/history/types'

import {
  getChanges,
  getDashboardSummary,
  type ChangesList,
  type ChangesListParams,
  type DashboardSummary,
} from './dashboard'
import { getDictionary, type DictionaryList, type DictionaryListParams } from './dictionary'
import {
  comparePeople,
  getNeighbors,
  getSimilarPeople,
  type NeighborsResult,
  type PeopleComparison,
  type SimilarPerson,
} from './graph'
import { getQuestionHistories } from './histories'
import { getMasters, type MasterList, type MasterListParams, type MasterType } from './masters'
import { getMe, type MeProfile } from './me'
import { getReviews, type ReviewCard, type ReviewStatus } from './reviews'
import {
  getSearchExamples,
  reopenSearchHistory,
  type ReopenPeriod,
  type ReopenReadyResponse,
} from './search'

/**
 * React Query 키와 조회 함수 모음. 키는 여기 팩토리로만 만든다 (훅에서 배열을 직접 쓰지 않음)
 *
 * - 키 앞에는 늘 [도메인, 계정, 로그인 세션]. 같은 탭에서 다른 계정으로 바꿔 로그인하면 앞 계정 캐시를 안 쓰고,
 *   앞 세션에서 보낸 요청의 늦은 응답이 지금 세션 캐시를 건드리지 않게
 * - `all(session)`: 그 도메인 캐시 전체. 한꺼번에 invalidate, remove 할 때 씀
 * - 조회는 `queryOptions`로 키와 queryFn을 같이 묶음 (`getQueryData`, `setQueryData` 타입도 따라옴)
 */

/** 캐시를 나누는 로그인 세션 (계정 + 로그인할 때마다 바뀌는 번호) */
export interface QuerySession {
  accountId: string | null
  version: number
}

/** 지금 로그인 세션. 훅 밖(뮤테이션 콜백 등)에서 씀. 화면에서는 useQuerySession */
export function getQuerySession(): QuerySession {
  const { accountId, sessionVersion } = useAuthStore.getState()
  return { accountId, version: sessionVersion }
}

/** 요청을 만든 로그인 세션이 지금도 그대로인지 (계정 전환·로그아웃 뒤의 늦은 조회·재시도를 막을 때) */
export function isSameSession(session: QuerySession) {
  const current = getQuerySession()
  return current.accountId === session.accountId && current.version === session.version
}

/** 권한 없음: 401(재발급도 실패), 403. 조회는 여기서 null로 바꾸고, 뮤테이션 실패 처리도 같은 판정을 씀 */
export function isDenied(error: unknown) {
  const status = isAxiosError(error) ? error.response?.status : undefined
  return status === 401 || status === 403
}

export const reviewQueries = {
  all: (session: QuerySession) => ['admin', 'reviews', session.accountId, session.version] as const,
  /**
   * 열린 검토 카드 (검토 대기 화면, 사이드바 개수가 같이 씀).
   * 권한이 없으면 오류 대신 null로 저장. 받아 둔 카드가 캐시에서 비워져서
   * 그 뒤 재조회가 네트워크 오류나 500으로 끝나도 앞 목록이 다시 보이지 않음 (다시 성공해야 보임)
   */
  open: (session: QuerySession) => reviewQueries.byStatus(session, 'open'),
  /** 수정 요청을 보내 둔 카드 (수정 요청 화면, 사이드바 개수). 권한 없음 처리는 open과 같음 (한쪽이 권한 없음이면 둘 다 null) */
  changesRequested: (session: QuerySession) => reviewQueries.byStatus(session, 'changes_requested'),
  byStatus: (session: QuerySession, status: ReviewStatus) =>
    queryOptions({
      queryKey: [...reviewQueries.all(session), status] as const,
      queryFn: async ({ signal, client }): Promise<ReviewCard[] | null> => {
        try {
          return await getReviews(status, signal)
        } catch (error) {
          if (signal.aborted || !isDenied(error)) throw error
          // 사이드바가 두 상태 목록을 다 들고 있어서, 다른 상태 캐시도 비움 (아직 신선해도 앞 카드가 안 보이게)
          const other = reviewQueries.byStatus(
            session,
            status === 'open' ? 'changes_requested' : 'open',
          )
          await client.cancelQueries({ queryKey: other.queryKey, exact: true })
          client.setQueryData(other.queryKey, null)
          return null
        }
      },
    }),
  /** 검토 결정 뮤테이션. 같은 세션의 결정 요청이 어디서든 진행 중인지 이 키로 셈 */
  decide: (session: QuerySession) => [...reviewQueries.all(session), 'decision'] as const,
}

/**
 * 마스터 조회(목록 · 선택지)가 권한 거부를 받으면 같은 세션의 다른 마스터 캐시도 즉시 비움.
 * 진행 중인 요청은 취소하고, 열려 있는 표·선택지(active)는 null로 바꿔 예전 행이 남지 않게,
 * 비활성(inactive) 캐시는 지워서 다른 탭으로 이동해도 예전 데이터가 보이지 않게 함.
 * 조회에서 호출하면 자신은 null을 반환하므로 제외하고, 쓰기에서 호출하면 모두 비움.
 */
export async function clearDeniedMasters(
  client: QueryClient,
  session: QuerySession,
  queryKey?: readonly unknown[],
) {
  const current = queryKey ? hashKey(queryKey) : undefined
  const otherMasters = {
    queryKey: masterQueries.all(session),
    predicate: (query: { queryHash: string }) => query.queryHash !== current,
  }
  await client.cancelQueries(otherMasters)
  client.setQueriesData({ ...otherMasters, type: 'active' }, null)
  client.removeQueries({ ...otherMasters, type: 'inactive' })
}

export const masterQueries = {
  all: (session: QuerySession) => ['admin', 'masters', session.accountId, session.version] as const,
  lists: (session: QuerySession) => [...masterQueries.all(session), 'list'] as const,
  options: (session: QuerySession, type: Extract<MasterType, 'client' | 'domain' | 'tech'>) =>
    queryOptions({
      queryKey: [...masterQueries.all(session), 'options', type] as const,
      networkMode: 'always',
      queryFn: async ({ signal, client, queryKey }) => {
        const entries: MasterList['entries'] = []
        const size = 200
        try {
          for (let page = 0; ; page++) {
            if (!isSameSession(session)) throw new CanceledError()
            const result = await getMasters({ type, query: '', page, size }, signal)
            entries.push(...result.entries)
            if (!result.entries.length || (page + 1) * size >= result.total) return entries
          }
        } catch (error) {
          if (signal.aborted || !isDenied(error)) throw error
          await clearDeniedMasters(client, session, queryKey)
          return null
        }
      },
    }),
  /** 새 마스터 추가 요청 (저장 중이면 추가 칸을 못 닫게 어디서든 셈) */
  create: (session: QuerySession) => [...masterQueries.all(session), 'create'] as const,
  /**
   * 마스터 목록 한 페이지 (종류 · 검색어 · 페이지).
   * 권한이 없으면 오류 대신 null로 저장하고, 같은 세션의 다른 마스터 캐시(활성 · 비활성)도 모두 비움
   */
  list: (session: QuerySession, params: MasterListParams) =>
    queryOptions({
      queryKey: [...masterQueries.lists(session), params] as const,
      queryFn: async ({ signal, client, queryKey }): Promise<MasterList | null> => {
        try {
          return await getMasters(params, signal)
        } catch (error) {
          if (signal.aborted || !isDenied(error)) throw error
          await clearDeniedMasters(client, session, queryKey)
          return null
        }
      },
      // 오프라인이면 기다리며 멈추지 않고 바로 실패 (다시 불러오기 버튼이 나오게)
      networkMode: 'always',
    }),
}

/** 처리 내역 조건 (페이지 크기 · 커서 빼고) */
export type ChangesFilter = Pick<ChangesListParams, 'source' | 'since' | 'q'>

export const dashboardQueries = {
  all: (session: QuerySession) =>
    ['admin', 'dashboard', session.accountId, session.version] as const,
  summary: (session: QuerySession, top = 10) =>
    queryOptions({
      queryKey: [...dashboardQueries.all(session), 'summary', top] as const,
      queryFn: async ({ signal }): Promise<DashboardSummary | null> => {
        try {
          return await getDashboardSummary(top, signal)
        } catch (error) {
          if (signal.aborted || !isDenied(error)) throw error
          return null
        }
      },
      networkMode: 'always',
    }),
  changes: (session: QuerySession, params: ChangesListParams = { limit: 100 }) =>
    queryOptions({
      queryKey: [...dashboardQueries.all(session), 'changes', params] as const,
      queryFn: async ({ signal }): Promise<ChangesList | null> => {
        try {
          return await getChanges(params, signal)
        } catch (error) {
          if (signal.aborted || !isDenied(error)) throw error
          return null
        }
      },
      networkMode: 'always',
    }),
  /** 조건(출처 · 시작 시각 · 검색어)마다 따로 캐시. 서버가 조건을 먼저 걸고 그 결과로 커서와 출처별 건수를 줌 */
  changesInfinite: (session: QuerySession, filter: ChangesFilter = {}, limit = 100) =>
    infiniteQueryOptions({
      queryKey: [...dashboardQueries.all(session), 'changes', 'infinite', limit, filter] as const,
      initialPageParam: undefined as string | undefined,
      queryFn: async ({ pageParam, signal, client, queryKey }): Promise<ChangesList | null> => {
        try {
          return await getChanges({ ...filter, limit, before: pageParam }, signal)
        } catch (error) {
          if (signal.aborted || !isDenied(error)) throw error
          // 다른 조건(탭 · 기간 · 검색어)으로 받아 둔 처리 내역도 지움. 안 지우면 그 탭으로 돌아갈 때 권한 없이 다시 보임.
          // 지금 쿼리는 빼고 지움 (같이 지워지면 null을 저장하기 전에 취소됨)
          const current = hashKey(queryKey)
          client.removeQueries({
            queryKey: [...dashboardQueries.all(session), 'changes', 'infinite'],
            type: 'inactive',
            predicate: (query) => query.queryHash !== current,
          })
          return null
        }
      },
      getNextPageParam: (lastPage) => lastPage?.nextBefore ?? undefined,
      networkMode: 'always',
    }),
}

/**
 * 검토 결정 뒤 홈 요약 · 처리 내역을 다시 받게 함. 기다리지 않음.
 * 홈의 대기 · 유형별 대기는 이 캐시에서, 사이드바 · 검토 목록은 검토 목록 캐시에서 읽어서,
 * 안 받으면 결정 직후 홈으로 돌아왔을 때 두 숫자가 신선도(30초)만큼 어긋남.
 * 진행 중인 조회는 먼저 취소함 (결정 전에 보낸 조회 결과가 그대로 남지 않게)
 */
export function refreshDashboard(client: QueryClient, queryKey: readonly unknown[]) {
  const filters = { queryKey }
  void client.cancelQueries(filters).then(() => client.invalidateQueries(filters))
}

export const meQueries = {
  all: (session: QuerySession) => ['me', session.accountId, session.version] as const,
  current: (session: QuerySession) =>
    queryOptions({
      queryKey: [...meQueries.all(session), 'profile'] as const,
      queryFn: async ({ signal }): Promise<MeProfile | null> => {
        try {
          return await getMe(signal)
        } catch (error) {
          if (signal.aborted || !isDenied(error)) throw error
          return null
        }
      },
      staleTime: 5 * 60 * 1000,
    }),
}

export const dictionaryQueries = {
  all: (session: QuerySession) =>
    ['admin', 'dictionary', session.accountId, session.version] as const,
  list: (session: QuerySession, params: DictionaryListParams) =>
    queryOptions({
      queryKey: [...dictionaryQueries.all(session), 'list', params] as const,
      queryFn: async ({ signal, client, queryKey }): Promise<DictionaryList | null> => {
        try {
          return await getDictionary(params, signal)
        } catch (error) {
          if (signal.aborted || !isDenied(error)) throw error
          const current = hashKey(queryKey)
          client.removeQueries({
            queryKey: dictionaryQueries.all(session),
            type: 'inactive',
            predicate: (query) => query.queryHash !== current,
          })
          return null
        }
      },
      networkMode: 'always',
    }),
}

export const historyQueries = {
  all: (session: QuerySession) =>
    ['search', 'histories', session.accountId, session.version] as const,
  list: (session: QuerySession) =>
    queryOptions({
      queryKey: [...historyQueries.all(session), 'list'] as const,
      queryFn: async ({ signal }): Promise<QuestionRecord[] | null> => {
        try {
          return await getQuestionHistories(signal)
        } catch (error) {
          if (signal.aborted || !isDenied(error)) throw error
          return null
        }
      },
      networkMode: 'always',
    }),
  resultKey: (session: QuerySession, historyId: string) =>
    [...historyQueries.all(session), 'result', historyId] as const,
  result: (session: QuerySession, historyId: string, step?: number) =>
    queryOptions({
      queryKey: [...historyQueries.resultKey(session, historyId), step ?? null] as const,
      queryFn: async ({ signal }): Promise<ReopenReadyResponse | null> => {
        try {
          if (!isSameSession(session)) throw new CanceledError()
          return await reopenSearchHistory(historyId, signal, step)
        } catch (error) {
          if (signal.aborted || !isDenied(error)) throw error
          return null
        }
      },
      retry: false,
      staleTime: 0,
      networkMode: 'always',
    }),
  /** 직접 고른 기간으로 다시 연 결과 (#268). 같은 기간을 다시 고르면 캐시를 씀 */
  periodResult: (session: QuerySession, historyId: string, step: number, period: ReopenPeriod) =>
    queryOptions({
      queryKey: [
        ...historyQueries.resultKey(session, historyId),
        step,
        'period',
        period.from,
        period.to,
      ] as const,
      queryFn: ({ signal }): Promise<ReopenReadyResponse> => {
        if (!isSameSession(session)) return Promise.reject(new CanceledError())
        return reopenSearchHistory(historyId, signal, step, period)
      },
      retry: false,
      staleTime: 5 * 60_000,
      networkMode: 'always',
    }),
}

export const searchQueries = {
  /** 예시 질문. 하루에 한 번 바뀌어서 화면을 옮겨 다녀도 다시 받지 않음 */
  examples: (session: QuerySession) =>
    queryOptions({
      queryKey: ['search', 'examples', session.accountId, session.version] as const,
      queryFn: ({ signal }): Promise<string[]> => {
        if (!isSameSession(session)) return Promise.reject(new CanceledError())
        return getSearchExamples(signal)
      },
      retry: false,
      // 서버가 막 떠서 아직 못 만들었으면 빈 목록이 옴. 그때는 다음에 다시 받음
      staleTime: ({ state }) => (state.data?.length ? 60 * 60_000 : 0),
    }),
}

export const graphQueries = {
  all: (session: QuerySession) => ['graph', session.accountId, session.version] as const,
  neighbors: (session: QuerySession, id: string, limit = 50) =>
    queryOptions({
      queryKey: [...graphQueries.all(session), 'neighbors', id, limit] as const,
      // 계정을 바꾼 뒤 앞 계정 키의 조회(재시도 포함)가 apiClient로 새 계정 토큰을 달고 나가지 않게, 보내기 전마다 세션을 확인
      queryFn: ({ signal }): Promise<NeighborsResult> => {
        if (!isSameSession(session)) return Promise.reject(new CanceledError())
        return getNeighbors(id, limit, signal)
      },
      retry: (failureCount, error) =>
        failureCount < 1 && isSameSession(session) && !isDenied(error) && !isCancel(error),
      // 오프라인이어도 기다리지 않고 바로 실패를 돌려줌 (화면을 떠난 뒤 연결이 돌아와 늦게 보내지지 않게, 다른 조회와 같음)
      networkMode: 'always',
      staleTime: 30_000,
    }),
  /** 비슷한 인재. 이력은 하루에 한 번 바뀌어서 같은 사람을 다시 열면 받은 것을 씀 */
  similar: (session: QuerySession, id: string, resultPeople: readonly string[]) =>
    queryOptions({
      queryKey: [...graphQueries.all(session), 'similar', id, resultPeople] as const,
      queryFn: ({ signal }): Promise<SimilarPerson[]> => {
        if (!isSameSession(session)) return Promise.reject(new CanceledError())
        return getSimilarPeople(id, resultPeople, signal)
      },
      retry: (failureCount, error) =>
        failureCount < 1 && isSameSession(session) && !isDenied(error) && !isCancel(error),
      networkMode: 'always',
      staleTime: 5 * 60_000,
    }),
  /** 여러 인물 비교. 담은 순서가 칸 순서라 키에 그대로 넣음 */
  compare: (session: QuerySession, people: readonly string[]) =>
    queryOptions({
      queryKey: [...graphQueries.all(session), 'compare', people] as const,
      queryFn: ({ signal }): Promise<PeopleComparison> => {
        if (!isSameSession(session)) return Promise.reject(new CanceledError())
        return comparePeople(people, signal)
      },
      retry: (failureCount, error) =>
        failureCount < 1 && isSameSession(session) && !isDenied(error) && !isCancel(error),
      networkMode: 'always',
      staleTime: 5 * 60_000,
    }),
}
