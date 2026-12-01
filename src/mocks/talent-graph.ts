import { subgraphSchema, type GraphEdge, type GraphNode } from '@/features/graph/types'

// TODO: 그래프 API가 나오면 교체 — 서버 GraphDB에 있는 인재 그래프의 작은 예시
// 결과 인물 8명은 Figma User1 / Main (82:203) 예시, 나머지는 펼쳐 볼 수 있게 덧붙인 값

const CLIENTS: GraphNode[] = [
  {
    id: 'c-skhynix',
    kind: 'client',
    name: 'SK하이닉스',
    code: 'C0007',
    caption: '제조 대내 Hi-Tech',
  },
  { id: 'c-sktelecom', kind: 'client', name: 'SK텔레콤', code: 'C0001', caption: '통신' },
  { id: 'c-nps', kind: 'client', name: '국민연금공단', code: 'C0031', caption: '공공' },
]

const PROGRAMS: GraphNode[] = [
  { id: 'b-kepla', kind: 'program', name: 'KEPLA 수요 공급 계획 고도화', code: 'B0012' },
  { id: 'b-sofa', kind: 'program', name: 'SOFA 통합 전환', code: 'B0007' },
  { id: 'b-billing', kind: 'program', name: '차세대 빌링', code: 'B0021' },
  { id: 'b-pension', kind: 'program', name: '연금 급여 심사 고도화', code: 'B0030' },
]

const PROJECTS: GraphNode[] = [
  {
    id: 'p-0768',
    kind: 'project',
    name: 'KEPLA 고도화 1차',
    code: 'P0768',
    caption: '2022.01 – 2022.12',
  },
  {
    id: 'p-0871',
    kind: 'project',
    name: 'KEPLA 고도화 2차',
    code: 'P0871',
    caption: '2023.03 – 2024.02',
  },
  {
    id: 'p-0948',
    kind: 'project',
    name: 'KEPLA 고도화 3차',
    code: 'P0948',
    caption: '2024.05 – 2025.06',
  },
  {
    id: 'p-0700',
    kind: 'project',
    name: 'SOFA 통합 전환',
    code: 'P0700',
    caption: '2021.01 – 2021.12',
  },
  {
    id: 'p-0233',
    kind: 'project',
    name: '차세대 빌링 구축',
    code: 'P0233',
    caption: '2022.01 – 2023.06',
  },
  {
    id: 'p-0412',
    kind: 'project',
    name: '급여 심사 고도화',
    code: 'P0412',
    caption: '2023.02 – 2023.12',
  },
]

const PEOPLE: GraphNode[] = [
  {
    id: 'u-park-sj',
    kind: 'person',
    name: '박성진',
    code: 'V0011',
    caption: '시니어 (전문가) · 31년',
  },
  {
    id: 'u-hong-jy',
    kind: 'person',
    name: '홍재영',
    code: 'V0024',
    caption: '시니어 (전문가) · 28년',
  },
  {
    id: 'u-lee-sj',
    kind: 'person',
    name: '이성진',
    code: 'V0031',
    caption: '시니어 (전문가) · 28년',
  },
  {
    id: 'u-heo-km',
    kind: 'person',
    name: '허경민',
    code: 'V0047',
    caption: '시니어 (전문가) · 23년',
  },
  { id: 'u-kim-sm', kind: 'person', name: '김상민', code: 'V0063', caption: '시니어 · 15년' },
  { id: 'u-jin-th', kind: 'person', name: '진태현', code: 'V0102', caption: '미들 · 9년' },
  { id: 'u-lee-sh', kind: 'person', name: '이세훈', code: 'V0128', caption: '미들 · 7년' },
  { id: 'u-kim-hj', kind: 'person', name: '김현준', code: 'V0177', caption: '주니어 · 4년' },
  { id: 'u-choi-he', kind: 'person', name: '최하은', code: 'V0156', caption: '시니어 · 14년' },
  { id: 'u-bae-ih', kind: 'person', name: '배인혁', code: 'V0078', caption: '시니어 · 17년' },
  {
    id: 'u-cho-sj',
    kind: 'person',
    name: '조성진',
    code: 'V0016',
    caption: '시니어 (전문가) · 25년',
  },
  { id: 'u-pyo-ks', kind: 'person', name: '표기석', code: 'V0018', caption: '미들 · 10년' },
  { id: 'u-kwon-yj', kind: 'person', name: '권연주', code: 'V0198', caption: '미들 · 8년' },
  { id: 'u-yoon-ms', kind: 'person', name: '윤민수', code: 'V0210', caption: '주니어 · 5년' },
]

const SKILLS: GraphNode[] = [
  ['s-pm', '프로젝트 관리', 'S0001'],
  ['s-issue', '이슈관리', 'S0002'],
  ['s-java', 'Java', 'S0036'],
  ['s-sql-tuning', 'SQL 성능개선', 'S0071'],
  ['s-react', 'React', 'S0059'],
  ['s-gitlab', 'GitLab', 'S0093'],
  ['s-ts', 'TypeScript', 'S0060'],
  ['s-spring', 'Spring Boot', 'S0042'],
  ['s-python', 'Python', 'S0037'],
  ['s-airflow', 'Airflow', 'S0088'],
  ['s-req', '요구사항 분석', 'S0005'],
  ['s-sql', 'SQL', 'S0070'],
  ['s-oracle', 'Oracle', 'S0067'],
  ['s-kafka', 'Kafka', 'S0050'],
].map(([id, name, code]) => ({ id, kind: 'skill' as const, name, code }))

/** [사람, 프로젝트, 역할] */
const PARTICIPATED: [string, string, string][] = [
  // KEPLA 1·2·3차를 모두 한 결과 인물
  ...(
    [
      ['u-park-sj', 'PM'],
      ['u-hong-jy', 'PL'],
      ['u-lee-sj', 'PL'],
      ['u-heo-km', '개발자'],
      ['u-kim-sm', 'AA'],
      ['u-jin-th', '개발자'],
      ['u-lee-sh', 'BA'],
      ['u-kim-hj', '개발자'],
    ] as const
  ).flatMap(([person, role]) =>
    ['p-0768', 'p-0871', 'p-0948'].map(
      (project) => [person, project, role] as [string, string, string],
    ),
  ),
  // 결과 인물의 다른 경력
  ['u-park-sj', 'p-0700', 'PM'],
  ['u-hong-jy', 'p-0233', 'PL'],
  ['u-lee-sj', 'p-0700', '개발자'],
  ['u-kim-sm', 'p-0412', 'AA'],
  ['u-jin-th', 'p-0233', '개발자'],
  // 한두 단계만 함께한 다른 참여자
  ['u-choi-he', 'p-0768', 'PL'],
  ['u-choi-he', 'p-0700', 'PL'],
  ['u-bae-ih', 'p-0871', 'AA'],
  ['u-bae-ih', 'p-0700', '개발자'],
  ['u-cho-sj', 'p-0948', '개발자'],
  ['u-cho-sj', 'p-0412', 'PM'],
  ['u-pyo-ks', 'p-0871', '개발자'],
  ['u-pyo-ks', 'p-0412', '개발자'],
  ['u-kwon-yj', 'p-0948', 'BA'],
  ['u-kwon-yj', 'p-0233', '개발자'],
  ['u-yoon-ms', 'p-0768', '개발자'],
]

const HAS_SKILL: Record<string, string[]> = {
  'u-park-sj': ['s-pm', 's-issue'],
  'u-hong-jy': ['s-java', 's-sql-tuning'],
  'u-lee-sj': ['s-react', 's-gitlab'],
  'u-heo-km': ['s-ts', 's-java'],
  'u-kim-sm': ['s-spring', 's-react'],
  'u-jin-th': ['s-python', 's-airflow'],
  'u-lee-sh': ['s-req', 's-sql'],
  'u-kim-hj': ['s-react', 's-ts'],
  'u-choi-he': ['s-java', 's-kafka'],
  'u-bae-ih': ['s-oracle', 's-java'],
  'u-cho-sj': ['s-oracle', 's-python'],
  'u-pyo-ks': ['s-java', 's-oracle'],
  'u-kwon-yj': ['s-react', 's-spring'],
  'u-yoon-ms': ['s-python', 's-sql'],
}

/** 프로젝트 → 사업 */
const IN_PROGRAM: Record<string, string> = {
  'p-0768': 'b-kepla',
  'p-0871': 'b-kepla',
  'p-0948': 'b-kepla',
  'p-0700': 'b-sofa',
  'p-0233': 'b-billing',
  'p-0412': 'b-pension',
}

/** 프로젝트 → 고객사 (ERD master.project.client_id, Neo4j FOR_CLIENT) */
const FOR_CLIENT: Record<string, string> = {
  'p-0768': 'c-skhynix',
  'p-0871': 'c-skhynix',
  'p-0948': 'c-skhynix',
  'p-0700': 'c-skhynix',
  'p-0233': 'c-sktelecom',
  'p-0412': 'c-nps',
}

const EDGES: GraphEdge[] = [
  ...PARTICIPATED.map(([source, target, role]) => ({
    id: `${source}>${target}`,
    type: 'PARTICIPATED_IN' as const,
    source,
    target,
    role,
  })),
  ...Object.entries(HAS_SKILL).flatMap(([source, skills]) =>
    skills.map((target) => ({
      id: `${source}>${target}`,
      type: 'HAS_SKILL' as const,
      source,
      target,
    })),
  ),
  ...Object.entries(IN_PROGRAM).map(([source, target]) => ({
    id: `${source}>${target}`,
    type: 'IN_PROGRAM' as const,
    source,
    target,
  })),
  ...Object.entries(FOR_CLIENT).map(([source, target]) => ({
    id: `${source}>${target}`,
    type: 'FOR_CLIENT' as const,
    source,
    target,
  })),
]

export const MOCK_TALENT_GRAPH = subgraphSchema.parse({
  nodes: [...CLIENTS, ...PROGRAMS, ...PROJECTS, ...PEOPLE, ...SKILLS],
  edges: EDGES,
})
