/**
 * 그래프에서 다시 묻기는 한 번에 하나만 — 답을 기다리는 동안 새 질문은 막고(서버 LLM 작업 중복 방지),
 * 답을 버리기로 한 경우(처음으로 · 뒤로 · 기록 고르기 · 노드 누르기 · 화면에서 내려감)는 요청을 취소하고 잠금을 바로 품
 */
export function createQueryGate(onPendingChange: (pending: boolean) => void) {
  let current: AbortController | null = null
  return {
    /** 새 질문 시작. 이미 기다리는 질문이 있으면 null */
    start(): AbortController | null {
      if (current) return null
      current = new AbortController()
      onPendingChange(true)
      return current
    },
    /** 답이 왔거나 실패함 — 그 사이 취소됐거나 다른 질문으로 바뀌었으면 아무것도 안 함 */
    finish(controller: AbortController) {
      if (current !== controller) return
      current = null
      onPendingChange(false)
    },
    /** 기다리던 질문을 버림 */
    cancel() {
      if (!current) return
      current.abort()
      current = null
      onPendingChange(false)
    },
  }
}

export type QueryGate = ReturnType<typeof createQueryGate>
