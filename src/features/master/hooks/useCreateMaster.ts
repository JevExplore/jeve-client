import { useMutation, useQueryClient } from '@tanstack/react-query'

import { addDictionaryAlias } from '@/api/dictionary'
import { createMaster, type MasterCreateBody, type MasterCreated } from '@/api/masters'
import { dashboardQueries, dictionaryQueries, masterQueries } from '@/api/query-keys'
import { getApiErrorMessage } from '@/api/response'
import { useQuerySession } from '@/common/hooks/useQuerySession'

export interface CreateMasterInput {
  body: MasterCreateBody
  /** 고객사 · 기술 · 역할만. 만든 뒤 별칭 사전에 따로 넣음 */
  firstAlias?: string
}

export interface CreateMasterResult {
  created: MasterCreated
  /** 마스터는 만들었는데 첫 별칭을 못 넣었으면 그 안내 (별칭 사전에서 다시 넣으면 됨) */
  aliasError: string | null
}

/** 마스터 추가 (+ 첫 별칭). 성공하면 마스터 · 별칭 사전 · 홈 요약을 다시 받음 */
export function useCreateMaster() {
  const session = useQuerySession()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ body, firstAlias }: CreateMasterInput): Promise<CreateMasterResult> => {
      const created = await createMaster(body)
      let aliasError: string | null = null
      if (firstAlias && body.type !== 'project') {
        try {
          await addDictionaryAlias({ type: body.type, code: created.code, alias: firstAlias })
        } catch (error) {
          aliasError = `${created.code}는 만들었는데 첫 별칭은 넣지 못했어요. ${
            getApiErrorMessage(error) ?? '별칭 사전에서 다시 넣어 주세요.'
          }`
        }
      }
      return { created, aliasError }
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: masterQueries.all(session) }),
        queryClient.invalidateQueries({ queryKey: dictionaryQueries.all(session) }),
        queryClient.invalidateQueries({ queryKey: dashboardQueries.all(session) }),
      ]),
  })
}
