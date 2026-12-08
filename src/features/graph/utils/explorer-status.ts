import type { ActiveQuery, LastAction } from '../hooks/explorer-reducer'
import type { GraphNode } from '../types'

interface StatusContext {
  nodes: Map<string, GraphNode>
  query: ActiveQuery | null
  /** 필터로 숨긴 노드 — 숫자에서 뺌 */
  hidden: ReadonlySet<string>
  /** 필터로 결과 인물과 끊겨 흐려진 노드 — 질의 답이면 강조되지 않으니 숫자에서 뺌 */
  dimmed: ReadonlySet<string>
}

/** 필터 때문에 안 보이거나 흐려져서 강조되지 않는 답 */
const concealed = (id: string, { hidden, dimmed }: Pick<StatusContext, 'hidden' | 'dimmed'>) =>
  hidden.has(id) || dimmed.has(id)

/** 마지막 동작을 화면 읽기 도구에 알려 줄 문장으로 (지금 필터 기준 숫자) */
export function describeLastAction(last: LastAction, context: StatusContext) {
  const { nodes, query, hidden } = context
  switch (last.type) {
    case 'none':
      return ''
    case 'expanded': {
      const name = nodes.get(last.id)?.name ?? ''
      const added = last.added.filter((id) => !hidden.has(id)).length
      if (last.truncated) {
        return added
          ? `${name}에 연결된 대상 ${last.total}개 중 일부(${added}개 추가)를 표시했어요.`
          : `${name}에 연결된 대상 ${last.total}개 중 일부만 표시돼 있어요.`
      }
      return added
        ? `${name}에 연결된 ${added}개를 펼쳤어요.`
        : `${name}에 연결된 대상은 모두 펼쳐져 있어요.`
    }
    case 'queried': {
      const total = query?.items.length ?? 0
      const shown = query?.items.filter((item) => !concealed(item.id, context)).length ?? 0
      if (shown) return `'${last.question}' 결과 ${shown}명을 강조했어요.`
      return total
        ? `'${last.question}' 결과 ${total}명이 모두 필터에 가려졌어요.`
        : `'${last.question}'에 맞는 사람이 없어요.`
    }
    case 'failed':
      return last.message
    case 'reset':
      return '처음 결과 그래프로 돌아왔어요.'
    case 'collapsed': {
      const name = nodes.get(last.id)?.name ?? ''
      return last.removed.length > 0
        ? `${name}에서 펼친 ${last.removed.length}개를 접었어요.`
        : `${name}을(를) 접었어요.`
    }
  }
}

/**
 * 그래프 위에 띄울 안내 — 후속 질문 답이 없음(empty) · 답은 있는데 필터로 전부 숨겨지거나 흐려짐(filtered)
 * · 질의 없이 결과 인물이 전부 필터에 가려짐(results-filtered, 이어 묻기 새 단계 답이 기본 기간에 다 가려진 경우 등)
 */
export type QueryNotice = 'empty' | 'filtered' | 'results-filtered' | null

export function queryNotice(
  query: ActiveQuery | null,
  filtered: Pick<StatusContext, 'hidden' | 'dimmed'>,
  /** 결과 인물 id — 질의가 없을 때 전부 가려졌는지 봄 */
  resultIds: readonly string[] = [],
): QueryNotice {
  if (!query) {
    return resultIds.length > 0 && resultIds.every((id) => concealed(id, filtered))
      ? 'results-filtered'
      : null
  }
  if (query.items.length === 0) return 'empty'
  return query.items.every((item) => concealed(item.id, filtered)) ? 'filtered' : null
}
