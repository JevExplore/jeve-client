import {
  useIsMutating,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { isAxiosError } from 'axios'

import {
  dashboardQueries,
  getQuerySession,
  isDenied,
  refreshDashboard,
  reviewQueries,
} from '@/api/query-keys'
import {
  decideReview,
  type ReviewCard,
  type ReviewDecision,
  type ReviewStatus,
} from '@/api/reviews'
import { getApiErrorCode } from '@/api/response'
import { useQuerySession } from '@/common/hooks/useQuerySession'
import { useAuthStore } from '@/common/stores/auth-store'

import { toChangeRequestItem, toReviewItem } from '../adapter'
import { ROW_EXIT_MS } from './useReviewQueue'
import type { ReviewItem } from '../types'

/** 결정 요청이 제한 시간 안에 응답을 못 받음 */
export const isDecisionTimeout = (error: unknown) =>
  isAxiosError(error) && (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT')

/** 그 상태의 검토 카드 (키 · 조회 함수 · 권한 없음 처리는 reviewQueries.byStatus) */
function useReviewCards<T>(status: ReviewStatus, select: (cards: ReviewCard[] | null) => T) {
  const session = useQuerySession()
  return useQuery({
    ...reviewQueries.byStatus(session, status),
    select,
    // 앱 기본값은 꺼져 있지만 검토 목록은 다른 관리자·정규화 서버가 계속 바꿔서, 탭으로 돌아오면 다시 받음
    // (빈 목록을 열어 둔 채 기다려도 새 카드가 들어오게)
    refetchOnWindowFocus: true,
  })
}

/** null: 접근 권한 없음 */
const toItems = (cards: ReviewCard[] | null) => cards?.map((card) => toReviewItem(card)) ?? null
const toChangeRequests = (cards: ReviewCard[] | null) =>
  cards?.map((card) => toChangeRequestItem(card)) ?? null
const toCount = (cards: ReviewCard[] | null) => cards?.length ?? null

export const useOpenReviews = () => useReviewCards('open', toItems)

/** 사이드바 개수용. 같은 캐시를 쓰고 카드 변환은 안 함 */
export const useOpenReviewCount = () => useReviewCards('open', toCount)

/** 수정 요청을 보내 둔 카드 (읽기 전용) */
export const useChangeRequests = () => useReviewCards('changes_requested', toChangeRequests)

/** 사이드바 수정 요청 개수. 수정 요청 화면과 같은 캐시 */
export const useChangeRequestCount = () => useReviewCards('changes_requested', toCount)

/**
 * 결정 보내기. 화면을 떠나도 훅 수준 콜백이라 실행됨 (사이드바 개수가 같이 맞춰짐)
 * - 성공: 행이 접히는 시간 뒤에 보낸 계정 캐시에서 그 카드 버전을 빼고 목록을 다시 받음. 다시 받기가 실패해도 처리한 카드가 안 되살아남
 * - 409(REVIEW4091): 그사이 다른 관리자가 처리했거나 원천이 바뀜 → 목록 다시 받기
 * 표에서 행이 접히는 모습과 오류 문구는 화면 쪽이 처리
 */
export interface DecideReviewInput {
  item: ReviewItem
  decision: ReviewDecision
  /** 누른 때의 로그인 세션. 보내기 직전에 바뀌었으면 다른 관리자 이름으로 기록되지 않게 안 보냄 */
  sessionVersion: number
}

/** 결정을 보낼 때의 계정 · 세션 기준 목록 키 */
interface DecideContext {
  key: ReturnType<typeof reviewQueries.open>['queryKey']
  changesRequestedKey: ReturnType<typeof reviewQueries.changesRequested>['queryKey']
  /** 홈 요약 · 처리 내역 캐시 전체 (결정하면 대기 · 유형별 대기 · 처리 내역이 바뀜) */
  dashboardKey: ReturnType<typeof dashboardQueries.all>
}

export function useDecideReview() {
  const queryClient = useQueryClient()
  // 화면을 떠났다 돌아오면 새 useMutation은 isPending false로 시작함. 같은 세션의 결정 요청이 어디서든
  // 진행 중이면 잠그도록 키로 묶어서 셈 (홈에 갔다 와서 같은 카드를 또 보내지 않게)
  const session = useQuerySession()
  const mutationKey = reviewQueries.decide(session)
  const inFlight = useIsMutating({ mutationKey, exact: true }) > 0
  // 이 세션에서 저장에 성공한 카드 버전. 캐시에서 빠지기 전(행 접히는 0.2초)에 화면에 다시 들어와도 같은 버전을 또 못 보냄
  const decidedVersions = useMutationState({
    filters: { mutationKey, exact: true, status: 'success' },
    select: (mutation) => {
      const input = mutation.state.variables as DecideReviewInput | undefined
      return input ? `${input.item.taskId}:${input.item.decisionRevision}` : ''
    },
  })
  /**
   * 수정 요청 목록 · 사이드바 개수를 다시 받음. 기다리지 않음.
   * 진행 중인 조회는 먼저 취소함. 받아 둔 목록이 없는 첫 조회는 invalidate가 취소하지 않고 그 요청을 그대로 써서
   * 결정 전에 보낸 조회 결과(방금 보낸 카드가 빠진 목록)가 남음
   */
  const refreshChangesRequested = (queryKey: DecideContext['changesRequestedKey']) => {
    const filters = { queryKey, exact: true }
    void queryClient.cancelQueries(filters).then(() => queryClient.invalidateQueries(filters))
  }
  const mutation = useMutation({
    mutationKey,
    // 오프라인이면 기다렸다 나중에 보내지 않고 바로 실패 (그사이 세션이 바뀔 수 있어서)
    networkMode: 'always',
    mutationFn: ({ item, decision, sessionVersion }: DecideReviewInput) => {
      if (sessionVersion !== useAuthStore.getState().sessionVersion) {
        return Promise.reject(
          new Error('로그인 세션이 바뀌어서 보내지 않았어요. 다시 골라 주세요.'),
        )
      }
      return decideReview(item.taskId, decision)
    },
    // 보낼 때의 계정 키 (응답 오기 전에 계정이 바뀌어도 그 계정 캐시만 건드림).
    // 계정은 보내는 지금 값, 세션 번호는 누른 때 값(input.sessionVersion)으로 덮어씀
    onMutate: ({ sessionVersion }): DecideContext => {
      const session = { ...getQuerySession(), version: sessionVersion }
      return {
        key: reviewQueries.open(session).queryKey,
        changesRequestedKey: reviewQueries.changesRequested(session).queryKey,
        dashboardKey: dashboardQueries.all(session),
      }
    },
    onSuccess: (_result, { item, decision }, context) => {
      refreshDashboard(queryClient, context.dashboardKey)
      // 수정 요청을 보냈으면 수정 요청 목록 · 사이드바 개수도 다시 받음
      if (decision.action === 'changes_requested')
        refreshChangesRequested(context.changesRequestedKey)
      setTimeout(() => {
        queryClient.setQueryData<ReviewCard[] | null>(context.key, (cards) =>
          cards?.filter(
            (card) =>
              card.taskId !== item.taskId || card.decisionRevision !== item.decisionRevision,
          ),
        )
        void queryClient.invalidateQueries({ queryKey: context.key })
      }, ROW_EXIT_MS)
    },
    onError: async (error, { item, decision }, context) => {
      if (!context) return
      const denied = isDenied(error)
      // 제한 시간 초과: 저장됐는지 모르니 목록을 다시 받아서 화면이 서버 상태를 따라가게.
      // 수정 요청이었으면 저장됐을 수 있어서 수정 요청 목록 · 사이드바 개수도 다시 받음.
      // 기다리지 않음 (재조회가 늦어도 안내는 바로 뜨고 제출 잠금도 풀리게)
      if (isDecisionTimeout(error)) {
        refreshDashboard(queryClient, context.dashboardKey)
        void queryClient.invalidateQueries({ queryKey: context.key, exact: true })
        if (decision.action === 'changes_requested')
          refreshChangesRequested(context.changesRequestedKey)
        return
      }
      if (!denied && getApiErrorCode(error) !== 'REVIEW4091') return
      await queryClient.cancelQueries({ queryKey: context.key, exact: true })
      if (denied) {
        // 수정 요청 목록도 권한 없음으로 (앞 카드 · 개수가 남지 않게)
        await queryClient.cancelQueries({ queryKey: context.changesRequestedKey, exact: true })
        queryClient.setQueryData(context.changesRequestedKey, null)
      } else {
        // 409: 다른 관리자가 먼저 처리함. 수정 요청을 보냈을 수 있어서 수정 요청 목록도 다시 받음
        refreshChangesRequested(context.changesRequestedKey)
        refreshDashboard(queryClient, context.dashboardKey)
      }
      // 권한 없음: 이 계정 목록을 비움 (null → 접근 안내). 409: 충돌한 버전만 빼고 최신 목록을 다시 받음
      queryClient.setQueryData<ReviewCard[] | null>(context.key, (cards) =>
        denied
          ? null
          : cards?.filter(
              (card) =>
                card.taskId !== item.taskId || card.decisionRevision !== item.decisionRevision,
            ),
      )
      // 충돌한 버전은 위에서 이미 빠져서 다시 못 보냄. 재조회는 기다리지 않음 (그동안 다른 카드 제출이 안 잠기게)
      if (!denied) void queryClient.invalidateQueries({ queryKey: context.key, exact: true })
    },
  })
  return {
    // 같은 렌더에서 두 번 눌러도(isPending이 화면에 반영되기 전) 한 번만. 진행 중 요청 수는 바로 바뀌어서 동기로 확인
    mutate: (...args: Parameters<typeof mutation.mutate>) => {
      if (queryClient.isMutating({ mutationKey, exact: true }) > 0) return
      mutation.mutate(...args)
    },
    isPending: mutation.isPending || inFlight,
    isDecided: (item: ReviewItem) =>
      decidedVersions.includes(`${item.taskId}:${item.decisionRevision}`),
  }
}
