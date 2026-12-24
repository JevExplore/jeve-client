import type { ReplayStep } from '@/api/search'

import type { SearchSessionEntry, SearchTurn } from '../stores/search-session-store'

/** 질문 기록 한 줄 */
export interface HistoryNode {
  /** 기록의 단계 번호(물은 순서). 기록에 저장되지 않은 결과면 null */
  step: number | null
  /** 이 화면에 있는 결과. 없으면 saved로 다시 열어야 함 */
  turn?: SearchTurn
  saved?: ReplayStep
  /** 이어 물은 앞 질문의 줄 번호. 처음 질문이면 null */
  parent: number | null
  /** 앞 질문에 먼저 이어 물은 질문이 있어서 거기서 갈라진 줄 */
  branched: boolean
  /** 들여쓸 칸 수. 갈라질 때마다 하나씩 */
  depth: number
}

interface Node extends Pick<HistoryNode, 'step' | 'turn' | 'saved'> {
  id: string
  children: Node[]
}

const stepId = (step: number) => `step:${step}`

/**
 * 질문 기록을 이어 물은 차례로 늘어놓음. 처음 이어 물은 질문은 앞 질문 바로 아래에 같은 칸으로 오고,
 * 같은 질문에서 다르게 이어 물은 것은 그 갈래가 끝난 뒤에 한 칸 들여서 옴. 갈라진 적이 없으면 물은 순서 그대로임
 */
export function historyTree(session: SearchSessionEntry): HistoryNode[] {
  const nodes = new Map<string, Node>()
  /** 결과의 sessionId → 그 결과가 있는 줄 */
  const byTurn = new Map<string, string>()
  const add = (id: string, part: Pick<Node, 'step' | 'turn' | 'saved'>) => {
    const node = nodes.get(id)
    if (node) Object.assign(node, part)
    else nodes.set(id, { id, ...part, children: [] })
  }
  for (const saved of session.steps ?? []) add(stepId(saved.step), { step: saved.step, saved })
  for (const turn of session.turns) {
    const id = turn.step ? stepId(turn.step) : turn.response.sessionId
    add(id, { step: turn.step ?? null, turn })
    byTurn.set(turn.response.sessionId, id)
  }

  /** 앞 질문. 서버가 알려 준 번호 → 이 화면에서 이어 물은 결과 → 바로 앞 번호(앞 단계 번호를 안 주던 서버) */
  const parentOf = ({ id, step, turn, saved }: Node): Node | undefined => {
    if (step && saved?.parentStep && saved.parentStep < step) {
      return nodes.get(stepId(saved.parentStep))
    }
    const after = turn?.after === undefined ? undefined : byTurn.get(turn.after)
    if (after !== undefined && after !== id) return nodes.get(after)
    return step && step > 1 ? nodes.get(stepId(step - 1)) : undefined
  }

  // 단계 번호 순서로, 저장되지 않은 결과는 물은 순서대로 그 뒤에
  const ordered = [...nodes.values()].toSorted(
    (a, b) => (a.step ?? Infinity) - (b.step ?? Infinity) || 0,
  )
  const roots: Node[] = []
  for (const node of ordered) (parentOf(node)?.children ?? roots).push(node)

  const rows: HistoryNode[] = []
  const rest = roots
    .map((node) => ({ node, parent: null as number | null, branched: false, depth: 0 }))
    .toReversed()
  for (let next = rest.pop(); next; next = rest.pop()) {
    const { node, ...place } = next
    const row = rows.push({ step: node.step, turn: node.turn, saved: node.saved, ...place }) - 1
    const children = node.children.map((child, index) => ({
      node: child,
      parent: row,
      branched: index > 0,
      depth: place.depth + (index > 0 ? 1 : 0),
    }))
    rest.push(...children.toReversed())
  }
  return rows
}
