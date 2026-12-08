import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query'

import { addDictionaryAlias } from '@/api/dictionary'
import { createMaster, type MasterCreateBody, type MasterCreated } from '@/api/masters'
import {
  clearDeniedMasters,
  dashboardQueries,
  dictionaryQueries,
  isDenied,
  masterQueries,
} from '@/api/query-keys'
import { getApiErrorMessage, isWriteOutcomeUnknown } from '@/api/response'
import { useQuerySession } from '@/common/hooks/useQuerySession'
import { useAuthStore } from '@/common/stores/auth-store'

export interface CreateMasterInput {
  body: MasterCreateBody
  /** 고객사 · 기술만. 만든 뒤 별칭 사전에 따로 넣음 */
  firstAlias?: string
  /** 추가를 누른 때의 로그인 세션 번호. 그사이 로그아웃 · 다른 계정 로그인이면 보내지 않음 */
  sessionVersion: number
  /** 폼이 내려간 뒤에도 등록 결과를 잃지 않도록 훅 성공 시 호출 */
  onSaved?: (result: CreateMasterResult) => void
  /** 폼이 내려간 뒤 등록 여부를 알 수 없는 오류가 났을 때 알림용 */
  onSaveError?: (error: unknown) => void
}

export interface CreateMasterResult {
  created: MasterCreated
  /** 마스터는 만들었는데 첫 별칭을 못 넣었거나 등록 여부를 모르면 그 안내 */
  aliasError: string | null
  /** 등록 성공이 확인된 첫 별칭 (검토 승인에서 같은 별칭을 다시 보내지 않게) */
  savedFirstAlias: string | null
}

/** 지금 이 세션에서 마스터를 저장하는 중인지 (저장 중에는 추가 칸을 닫거나 탭을 못 바꾸게) */
export function useCreatingMaster() {
  const session = useQuerySession()
  return useIsMutating({ mutationKey: masterQueries.create(session), exact: true }) > 0
}

/** 마스터 추가 (+ 첫 별칭). 성공하면 마스터 · 별칭 사전 · 홈 요약을 다시 받음 */
export function useCreateMaster() {
  const session = useQuerySession()
  const queryClient = useQueryClient()
  const isCurrentSession = (version: number) => useAuthStore.getState().sessionVersion === version

  return useMutation({
    mutationKey: masterQueries.create(session),
    networkMode: 'always',
    mutationFn: async ({
      body,
      firstAlias,
      sessionVersion,
    }: CreateMasterInput): Promise<CreateMasterResult> => {
      if (!isCurrentSession(sessionVersion)) {
        throw new Error('로그인 세션이 바뀌어서 보내지 않았어요. 다시 추가해 주세요.')
      }
      const created = await createMaster(body)
      let aliasError: string | null = null
      let savedFirstAlias: string | null = null
      if (firstAlias && (body.type === 'client' || body.type === 'tech')) {
        // 마스터를 만드는 사이 계정이 바뀌었으면 첫 별칭은 다른 계정으로 보내지 않음
        if (!isCurrentSession(sessionVersion)) {
          aliasError = `${created.code}는 만들었는데 로그인 세션이 바뀌어서 첫 별칭은 넣지 않았어요. 별칭 사전에서 넣어 주세요.`
        } else {
          try {
            await addDictionaryAlias({ type: body.type, code: created.code, alias: firstAlias })
            savedFirstAlias = firstAlias
          } catch (error) {
            if (isCurrentSession(sessionVersion) && isDenied(error)) {
              await clearDeniedMasters(queryClient, session)
            }
            aliasError = isWriteOutcomeUnknown(error)
              ? `${created.code}를 추가했어요. 첫 별칭의 등록 여부는 별칭 사전에서 확인해 주세요.`
              : `${created.code}는 만들었는데 첫 별칭은 넣지 못했어요. ${
                  getApiErrorMessage(error) ?? '별칭 사전에서 다시 넣어 주세요.'
                }`
          }
        }
      }
      return { created, aliasError, savedFirstAlias }
    },
    onError: (error, { sessionVersion, onSaveError }) => {
      if (!isCurrentSession(sessionVersion)) return
      if (isDenied(error)) return clearDeniedMasters(queryClient, session)
      if (isWriteOutcomeUnknown(error)) {
        void queryClient.invalidateQueries({ queryKey: masterQueries.all(session) })
        void queryClient.invalidateQueries({ queryKey: dashboardQueries.all(session) })
        onSaveError?.(error)
      }
    },
    onSuccess: async (result, { body, sessionVersion, onSaved }) => {
      if (!isCurrentSession(sessionVersion)) return
      onSaved?.(result)
      // 생성 전부터 진행 중이던 선택지 조회 결과가 새 항목을 빠뜨린 채 캐시에 남지 않게 한다.
      if (body.type === 'client' || body.type === 'tech') {
        const selection = {
          queryKey: masterQueries.options(session, body.type).queryKey,
          exact: true,
        }
        await queryClient.cancelQueries(selection)
        await queryClient.invalidateQueries({ ...selection, refetchType: 'none' })
      }
      void queryClient.invalidateQueries({ queryKey: dictionaryQueries.all(session) })
      void queryClient.invalidateQueries({ queryKey: dashboardQueries.all(session) })
      // 뒤에 떠 있는 마스터 표 재조회가 느려도 등록 결과 안내와 패널 닫기를 막지 않음
      void queryClient.invalidateQueries({ queryKey: masterQueries.lists(session) })
    },
  })
}
