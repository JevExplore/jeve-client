import type { ActiveQuery, LastAction } from '../hooks/explorer-reducer'
import type { GraphNode } from '../types'

interface StatusContext {
  nodes: Map<string, GraphNode>
  query: ActiveQuery | null
  /** 필터로 숨긴 결과 인물 — 숫자에서 뺌 */
  hidden: Set<string>
}

/** 마지막 동작을 화면 읽기 도구에 알려 줄 문장으로 (지금 필터 기준 숫자) */
export function describeLastAction(last: LastAction, { nodes, query, hidden }: StatusContext) {
  switch (last.type) {
    case 'none':
      return ''
    case 'expanded': {
      const name = nodes.get(last.id)?.name ?? ''
      const added = last.added.filter((id) => !hidden.has(id)).length
      return added
        ? `${name}에 연결된 ${added}개를 펼쳤어요.`
        : `${name}에 연결된 대상은 모두 펼쳐져 있어요.`
    }
    case 'queried': {
      const shown = query?.items.filter((item) => !hidden.has(item.id)).length ?? 0
      return shown
        ? `'${last.question}' 결과 ${shown}명을 강조했어요.`
        : `'${last.question}'에 맞는 사람이 없어요.`
    }
    case 'cleared':
      return '질의 강조를 지웠어요.'
    case 'failed':
      return last.message
    case 'reset':
      return '처음 결과 그래프로 돌아왔어요.'
  }
}
