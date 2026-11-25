import { searchResultSchema, type SearchResult } from '@/features/graph/types'

import { MOCK_TALENT_GRAPH } from './talent-graph'

const PEOPLE = [
  {
    id: 'u-park-sj',
    name: '박성진',
    level: '시니어',
    expert: true,
    years: 31,
    grade: 'Master',
    roles: ['PM'],
    phases: '1·2·3차',
    skills: ['프로젝트 관리', '이슈관리'],
    projectCount: 30,
    colleagueCount: 75,
  },
  {
    id: 'u-hong-jy',
    name: '홍재영',
    level: '시니어',
    expert: true,
    years: 28,
    roles: ['PL'],
    phases: '1·2·3차',
    skills: ['Java', 'SQL 성능개선'],
    projectCount: 38,
    colleagueCount: 89,
  },
  {
    id: 'u-lee-sj',
    name: '이성진',
    level: '시니어',
    expert: true,
    years: 28,
    roles: ['PL'],
    phases: '1·2·3차',
    skills: ['React', 'GitLab'],
    projectCount: 33,
    colleagueCount: 81,
  },
  {
    id: 'u-heo-km',
    name: '허경민',
    level: '시니어',
    expert: true,
    years: 23,
    roles: ['개발자'],
    phases: '1·2·3차',
    skills: ['TypeScript', 'Java'],
    projectCount: 25,
    colleagueCount: 55,
  },
  {
    id: 'u-kim-sm',
    name: '김상민',
    level: '시니어',
    expert: false,
    years: 15,
    roles: ['AA', '개발자'],
    phases: '1·2·3차',
    skills: ['Spring Boot', 'React'],
    projectCount: 21,
    colleagueCount: 80,
  },
  {
    id: 'u-jin-th',
    name: '진태현',
    level: '미들',
    expert: false,
    years: 9,
    roles: ['개발자'],
    phases: '1·2·3차',
    skills: ['Python', 'Airflow'],
    projectCount: 14,
    colleagueCount: 42,
  },
  {
    id: 'u-lee-sh',
    name: '이세훈',
    level: '미들',
    expert: false,
    years: 7,
    roles: ['BA'],
    phases: '1·2·3차',
    skills: ['요구사항 분석', 'SQL'],
    projectCount: 11,
    colleagueCount: 37,
  },
  {
    id: 'u-kim-hj',
    name: '김현준',
    level: '주니어',
    expert: false,
    years: 4,
    roles: ['개발자'],
    phases: '1·2·3차',
    skills: ['React', 'TypeScript'],
    projectCount: 6,
    colleagueCount: 19,
  },
]

/** 질의에 맞은 경로: 고객사 → 사업 → 1·2·3차 프로젝트 → 결과 인물 */
const PATH_NODES = new Set([
  'c-skhynix',
  'b-kepla',
  'p-0768',
  'p-0871',
  'p-0948',
  ...PEOPLE.map((p) => p.id),
])

// TODO: 검색 API가 나오면 교체 (Figma User1 / Main – 필터 열림 82:203 예시)
export const MOCK_SEARCH_RESULT: SearchResult = searchResultSchema.parse({
  business: { name: 'KEPLA', code: 'B0012' },
  client: 'SK하이닉스',
  filters: {
    criteria: 'business',
    roles: [],
    levels: [],
    clients: ['SK하이닉스'],
    period: { from: '2022.01', to: '2026.06' },
  },
  people: PEOPLE,
  followUps: ['이 중 React를 써 본 사람', '이 중 PL을 맡은 사람', 'SOFA를 함께 한 사람'],
  graph: {
    nodes: MOCK_TALENT_GRAPH.nodes.filter((n) => PATH_NODES.has(n.id)),
    edges: MOCK_TALENT_GRAPH.edges.filter(
      (e) => PATH_NODES.has(e.source) && PATH_NODES.has(e.target),
    ),
  },
})

/** 고객사 필터 '+ 추가'에서 고를 수 있는 곳 */
export const MOCK_CLIENT_OPTIONS = [
  'SK하이닉스',
  'SK텔레콤',
  'SK이노베이션',
  'SK에너지',
  'SK브로드밴드',
]
