import { edgeRoles, type GraphEdge, type QueryResult } from '@/features/graph/types'

import { MOCK_TALENT_GRAPH } from './talent-graph'

// TODO: 그래프 질의 API가 나오면 삭제 — 서버가 질문을 그래프 질의로 바꿔 답함
// 목업은 질문 속 기술 · 역할 · 사업 이름만 알아듣고, 여러 개면 모두 맞는 사람만 남김 (그리고)
// '이 중'으로 물으면 결과 인물 안에서, 아니면 그래프 전체 사람에서 찾음

const ROLES = ['PM', 'PL', '개발자', 'AA', 'BA', '컨설턴트']

interface Match {
  nodes: string[]
  edges: string[]
  reason: string
}

const { nodes, edges } = MOCK_TALENT_GRAPH
const byId = new Map(nodes.map((n) => [n.id, n]))
const nameOf = (id: string) => byId.get(id)?.name ?? id
const projectsOf = (person: string) =>
  edges.filter((e) => e.type === 'PARTICIPATED_IN' && e.source === person)
const programOf = (project: string) =>
  edges.find((e) => e.type === 'IN_PROGRAM' && e.source === project)

/** 질문 속 낱말 하나(조건)에 맞는 사람 → 그 까닭을 보여 줄 노드 · 선 */
type Condition = Map<string, Match>

function skillCondition(skillId: string, people: string[]): Condition {
  const matches: Condition = new Map()
  for (const e of edges) {
    if (e.type !== 'HAS_SKILL' || e.target !== skillId || !people.includes(e.source)) continue
    matches.set(e.source, {
      nodes: [e.source, skillId],
      edges: [e.id],
      reason: `${nameOf(skillId)} 보유`,
    })
  }
  return matches
}

function roleCondition(role: string, people: string[]): Condition {
  const matches: Condition = new Map()
  for (const person of people) {
    const joined = projectsOf(person).filter((e) => edgeRoles(e).includes(role))
    if (joined.length === 0) continue
    matches.set(person, {
      nodes: [person, ...joined.map((e) => e.target)],
      edges: joined.map((e) => e.id),
      reason: `${role} ${joined.length}번`,
    })
  }
  return matches
}

function programCondition(programId: string, people: string[]): Condition {
  const matches: Condition = new Map()
  for (const person of people) {
    const joined = projectsOf(person).filter((e) => programOf(e.target)?.target === programId)
    if (joined.length === 0) continue
    const phases = joined.map((e) => programOf(e.target)).filter((e): e is GraphEdge => !!e)
    matches.set(person, {
      nodes: [person, programId, ...joined.map((e) => e.target)],
      edges: [...joined.map((e) => e.id), ...phases.map((e) => e.id)],
      reason: `${nameOf(programId)} · ${[...new Set(joined.flatMap(edgeRoles))].join(', ')}`,
    })
  }
  return matches
}

/**
 * 질문에 그 낱말이 있는지 — 영문은 다른 영문 낱말 안에 든 경우를 빼고 셈
 * (예: 'BA'가 'database' 안에서 맞지 않게). 한글은 조사가 붙으니(PL을, SOFA를) 앞뒤를 따지지 않음
 */
function mentions(text: string, word: string) {
  const escaped = word.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'i').test(text)
}

/** '이 중' · '이 결과에서'로 물으면 결과 인물 안에서만 좁힘 */
const NARROW = /이\s*중|이\s*결과|이\s*사람들/

/**
 * 결과 그래프에서 다시 묻기
 * - '이 중 React를 써 본 사람' → 결과 인물 안에서 좁힘
 * - 'SOFA를 함께 한 사람' → 그래프 전체 사람에서 찾음 (결과 밖 다른 참여자도)
 * @param resultPeople 지금 결과에 든 사람 (필터로 숨긴 사람 빼고)
 * @param excluded 필터로 숨긴 결과 인물 (전체에서 찾을 때도 뺌)
 */
export function mockQueryGraph(
  question: string,
  resultPeople: string[],
  excluded: string[],
): QueryResult {
  const text = question.toLowerCase()
  const scope = NARROW.test(question) ? 'result' : 'all'
  const people =
    scope === 'result'
      ? resultPeople
      : nodes.filter((n) => n.kind === 'person' && !excluded.includes(n.id)).map((n) => n.id)
  const conditions: Condition[] = [
    ...nodes
      .filter((n) => n.kind === 'skill' && mentions(text, n.name))
      .map((n) => skillCondition(n.id, people)),
    ...ROLES.filter((r) => mentions(text, r)).map((r) => roleCondition(r, people)),
    // 사업은 이름 첫 낱말로 알아들음 (예: SOFA, KEPLA, 차세대, 연금)
    ...nodes
      .filter((n) => n.kind === 'program' && mentions(text, n.name.split(' ')[0]!))
      .map((n) => programCondition(n.id, people)),
  ]

  // 결과 인물을 먼저, 그다음 다른 참여자
  const answer = (conditions.length ? people.filter((p) => conditions.every((c) => c.has(p))) : [])
    .slice()
    .sort((a, b) => Number(resultPeople.includes(b)) - Number(resultPeople.includes(a)))
  const nodeIds = new Set<string>()
  const edgeIds = new Set<string>()
  const items = answer.map((person) => {
    const reasons = conditions.map((c) => c.get(person)!)
    for (const r of reasons) {
      r.nodes.forEach((id) => nodeIds.add(id))
      r.edges.forEach((id) => edgeIds.add(id))
    }
    return {
      id: person,
      label: `${nameOf(person)} — ${reasons.map((r) => r.reason).join(' · ')}`,
      inResult: resultPeople.includes(person),
    }
  })

  return {
    question,
    scope,
    items,
    graph: {
      nodes: nodes.filter((n) => nodeIds.has(n.id)),
      edges: edges.filter((e) => edgeIds.has(e.id)),
    },
  }
}
