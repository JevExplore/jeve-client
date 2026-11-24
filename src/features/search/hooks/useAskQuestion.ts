import { useNavigate } from 'react-router'

import { useHistoryStore } from '@/features/history'
import { searchResultPath } from '@/router/paths'

import { questionTextSchema } from '../schemas'

/**
 * 질문하기 — 기록에 남기고 결과 화면으로 이동. 보낼 수 없는 질문이면 false
 * TODO: 질문 API가 나오면 서버에 보내고 받은 id로 이동
 */
export function useAskQuestion() {
  const add = useHistoryStore((state) => state.add)
  const navigate = useNavigate()

  return (text: string) => {
    const parsed = questionTextSchema.safeParse(text)
    if (!parsed.success) return false
    const record = add(parsed.data)
    void navigate(searchResultPath(record.id))
    return true
  }
}
