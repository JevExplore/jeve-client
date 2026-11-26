import { mockQueryGraph } from '@/mocks/graph-query'
import { mockPersonDetail } from '@/mocks/person-detail'
import { MOCK_TALENT_GRAPH } from '@/mocks/talent-graph'

import {
  personDetailSchema,
  queryResultSchema,
  subgraphSchema,
  type PersonDetail,
  type QueryResult,
  type Subgraph,
} from '../types'

/**
 * 한 노드와 바로 이어진 이웃 (GraphDB의 1단계 이웃 질의)
 * TODO: 그래프 API가 나오면 서버 질의로 교체 — 응답은 지금처럼 subgraphSchema로 검사
 */
export async function getNeighbors(id: string): Promise<Subgraph> {
  const edges = MOCK_TALENT_GRAPH.edges.filter((e) => e.source === id || e.target === id)
  const ids = new Set(edges.flatMap((e) => [e.source, e.target]))
  return subgraphSchema.parse({
    nodes: MOCK_TALENT_GRAPH.nodes.filter((n) => ids.has(n.id)),
    edges,
  })
}

/**
 * 결과 그래프에서 다시 묻기 (관계 질의) — 답에 든 사람과, 그 답을 보여 줄 노드 · 선
 * '이 중 ~'이면 결과 인물 안에서 좁히고, 아니면 그래프 전체에서 찾음 (범위는 응답의 scope)
 * @param resultPeople 지금 결과에 든 사람 id (필터로 숨긴 사람 빼고)
 * @param excluded 필터로 숨긴 결과 인물 id
 * TODO: 그래프 질의 API가 나오면 서버 질의로 교체 — 응답은 queryResultSchema로 검사
 */
export async function queryGraph(
  question: string,
  resultPeople: string[],
  excluded: string[],
): Promise<QueryResult> {
  return queryResultSchema.parse(mockQueryGraph(question, resultPeople, excluded))
}

/**
 * 결과 인물 한 명의 상세 — 인사 정보 · AI 추천 이유 · 검색한 사업의 프로젝트 · 전체 이력
 * @param businessCode 검색 결과를 묶은 사업 (추천 이유와 '프로젝트 상세'가 이 사업 기준)
 * TODO: 인물 API가 나오면 서버 질의로 교체 — 응답은 personDetailSchema로 검사
 */
export async function getPersonDetail(id: string, businessCode: string): Promise<PersonDetail> {
  const detail = mockPersonDetail(id, businessCode)
  if (!detail) throw new Error(`인물을 찾을 수 없어요: ${id}`)
  return personDetailSchema.parse(detail)
}
