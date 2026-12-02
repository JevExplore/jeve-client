import { subgraphSchema, type GraphEdge, type GraphNode, type Ref } from '@/features/graph/types'

// TODO: 그래프 API가 나오면 교체 — 서버 GraphDB에 있는 인재 그래프의 작은 예시 (jeve-graphdb#77 응답 형식)
// 결과 인물 8명은 Figma User1 / Main (82:203) 예시, 나머지는 펼쳐 볼 수 있게 덧붙인 값

const ref = (id: string, name: string): Ref => ({ id, name })

const DOMAIN = {
  manufacturing: ref('D0003', '제조'),
  telecom: ref('D0001', '통신'),
  public: ref('D0005', '공공'),
}

const CLIENT = {
  skhynix: ref('C0007', 'SK하이닉스'),
  sktelecom: ref('C0001', 'SK텔레콤'),
  nps: ref('C0031', '국민연금공단'),
}

const CLIENTS: GraphNode[] = [
  {
    ...CLIENT.skhynix,
    kind: 'client',
    attrs: { displayName: 'SK하이닉스', abbr: 'SKHy', domain: DOMAIN.manufacturing },
  },
  {
    ...CLIENT.sktelecom,
    kind: 'client',
    attrs: { displayName: 'SK텔레콤', abbr: 'SKT', domain: DOMAIN.telecom },
  },
  {
    ...CLIENT.nps,
    kind: 'client',
    attrs: { displayName: '국민연금공단', abbr: 'NPS', domain: DOMAIN.public },
  },
]

/** [사업, 종류, 고객사] */
const PROGRAM_SPECS = [
  [ref('B0012', 'KEPLA 수요 공급 계획 고도화'), '단계형', CLIENT.skhynix],
  [ref('B0007', 'SOFA 통합 전환'), '일반', CLIENT.skhynix],
  [ref('B0021', '차세대 빌링'), '일반', CLIENT.sktelecom],
  [ref('B0030', '연금 급여 심사 고도화'), '일반', CLIENT.nps],
] as const

/** [프로젝트, 시작, 종료, 사업, 차수] — 고객사 · 도메인은 사업을 따라감 */
const PROJECT_SPECS = [
  [ref('P0768', 'KEPLA 고도화 1차'), '2022-01', '2022-12', 'B0012', 1],
  [ref('P0871', 'KEPLA 고도화 2차'), '2023-03', '2024-02', 'B0012', 2],
  [ref('P0948', 'KEPLA 고도화 3차'), '2024-05', '2025-06', 'B0012', 3],
  [ref('P0700', 'SOFA 통합 전환'), '2021-01', '2021-12', 'B0007', 1],
  [ref('P0233', '차세대 빌링 구축'), '2022-01', '2023-06', 'B0021', 1],
  [ref('P0412', '급여 심사 고도화'), '2023-02', '2023-12', 'B0030', 1],
] as const

/** [사람, 경력 연수, 사내 참여 프로젝트 수, 같이 일한 사람 수] */
const PERSON_SPECS = [
  [ref('V0011', '박성진'), 31, 30, 75],
  [ref('V0024', '홍재영'), 28, 38, 89],
  [ref('V0031', '이성진'), 28, 33, 81],
  [ref('V0047', '허경민'), 23, 25, 55],
  [ref('V0063', '김상민'), 15, 21, 80],
  [ref('V0102', '진태현'), 9, 14, 42],
  [ref('V0128', '이세훈'), 7, 11, 37],
  [ref('V0177', '김현준'), 4, 6, 19],
  [ref('V0156', '최하은'), 14, 18, 44],
  [ref('V0078', '배인혁'), 17, 22, 51],
  [ref('V0016', '조성진'), 25, 27, 63],
  [ref('V0018', '표기석'), 10, 13, 30],
  [ref('V0198', '권연주'), 8, 9, 24],
  [ref('V0210', '윤민수'), 5, 7, 16],
] as const

const SKILL = {
  pm: ref('S0001', '프로젝트 관리'),
  issue: ref('S0002', '이슈관리'),
  req: ref('S0005', '요구사항 분석'),
  java: ref('S0036', 'Java'),
  python: ref('S0037', 'Python'),
  spring: ref('S0042', 'Spring Boot'),
  kafka: ref('S0050', 'Kafka'),
  react: ref('S0059', 'React'),
  ts: ref('S0060', 'TypeScript'),
  oracle: ref('S0067', 'Oracle'),
  sql: ref('S0070', 'SQL'),
  sqlTuning: ref('S0071', 'SQL 성능개선'),
  airflow: ref('S0088', 'Airflow'),
  gitlab: ref('S0093', 'GitLab'),
}

const SKILL_CATEGORY: Record<string, string> = {
  S0001: '사업관리',
  S0002: '사업관리',
  S0005: '분석설계',
  S0036: '개발_언어',
  S0037: '개발_언어',
  S0042: '개발_프레임워크',
  S0050: '미들웨어',
  S0059: '개발_프레임워크',
  S0060: '개발_언어',
  S0067: 'DB운영_RDB',
  S0070: 'DB운영_RDB',
  S0071: 'DB운영_RDB',
  S0088: '데이터',
  S0093: 'DevOps',
}

const ROLE = {
  PM: ref('R0001', 'PM'),
  PL: ref('R0002', 'PL'),
  개발자: ref('R0003', '개발자'),
  AA: ref('R0004', 'AA'),
  BA: ref('R0005', 'BA'),
}
type RoleName = keyof typeof ROLE

/** [사람, 프로젝트, 역할] */
const PARTICIPATED: [string, string, RoleName][] = [
  // KEPLA 1·2·3차를 모두 한 결과 인물
  ...(
    [
      ['V0011', 'PM'],
      ['V0024', 'PL'],
      ['V0031', 'PL'],
      ['V0047', '개발자'],
      ['V0063', 'AA'],
      ['V0102', '개발자'],
      ['V0128', 'BA'],
      ['V0177', '개발자'],
    ] as const
  ).flatMap(([person, role]) =>
    ['P0768', 'P0871', 'P0948'].map(
      (project) => [person, project, role] as [string, string, RoleName],
    ),
  ),
  // 결과 인물의 다른 경력
  ['V0011', 'P0700', 'PM'],
  ['V0024', 'P0233', 'PL'],
  ['V0031', 'P0700', '개발자'],
  ['V0063', 'P0412', 'AA'],
  ['V0102', 'P0233', '개발자'],
  // 한두 단계만 함께한 다른 참여자
  ['V0156', 'P0768', 'PL'],
  ['V0156', 'P0700', 'PL'],
  ['V0078', 'P0871', 'AA'],
  ['V0078', 'P0700', '개발자'],
  ['V0016', 'P0948', '개발자'],
  ['V0016', 'P0412', 'PM'],
  ['V0018', 'P0871', '개발자'],
  ['V0018', 'P0412', '개발자'],
  ['V0198', 'P0948', 'BA'],
  ['V0198', 'P0233', '개발자'],
  ['V0210', 'P0768', '개발자'],
]

/** 역할을 여럿 맡은 참여 — `사람-프로젝트` → 위 역할 말고 더 맡은 역할 (필터로 한 역할만 끄는 경우 확인용) */
const EXTRA_ROLES: Record<string, RoleName[]> = {
  'V0063-P0412': ['개발자'],
}

/** 사람 → 보유 기술 (숙련 높은 순) */
const HAS_SKILL: Record<string, Ref[]> = {
  V0011: [SKILL.pm, SKILL.issue],
  V0024: [SKILL.java, SKILL.sqlTuning],
  V0031: [SKILL.react, SKILL.gitlab],
  V0047: [SKILL.ts, SKILL.java],
  V0063: [SKILL.spring, SKILL.react],
  V0102: [SKILL.python, SKILL.airflow],
  V0128: [SKILL.req, SKILL.sql],
  V0177: [SKILL.react, SKILL.ts],
  V0156: [SKILL.java, SKILL.kafka],
  V0078: [SKILL.oracle, SKILL.java],
  V0016: [SKILL.oracle, SKILL.python],
  V0018: [SKILL.java, SKILL.oracle],
  V0198: [SKILL.react, SKILL.spring],
  V0210: [SKILL.python, SKILL.sql],
}

const programOf = (id: string) => PROGRAM_SPECS.find(([program]) => program.id === id)!
/** 시작 ~ 종료 일수 (YYYY-MM은 그 달 1일 ~ 마지막 날) */
const daysBetween = (start: string, end: string) => {
  const [sy, sm] = start.split('-').map(Number)
  const [ey, em] = end.split('-').map(Number)
  return Math.round((Date.UTC(ey!, em!, 0) - Date.UTC(sy!, sm! - 1, 1)) / 86_400_000) + 1
}

const PROJECTS: GraphNode[] = PROJECT_SPECS.map(([project, start, end, programId, phase]) => {
  const [program, , client] = programOf(programId)
  const domain = CLIENTS.find((c) => c.id === client.id)!
  return {
    ...project,
    kind: 'project',
    attrs: {
      start,
      end,
      client,
      domain: domain.kind === 'client' ? domain.attrs.domain : DOMAIN.manufacturing,
      program,
      phase,
      headcount: PARTICIPATED.filter(([, p]) => p === project.id).length,
    },
  }
})

const PROGRAMS: GraphNode[] = PROGRAM_SPECS.map(([program, type, client]) => {
  const phases = PROJECT_SPECS.filter(([, , , programId]) => programId === program.id)
  return {
    ...program,
    kind: 'program',
    attrs: {
      type,
      client,
      phaseCount: phases.length,
      start: phases.map(([, start]) => start).sort()[0] ?? null,
      end:
        phases
          .map(([, , end]) => end)
          .sort()
          .at(-1) ?? null,
    },
  }
})

const PEOPLE: GraphNode[] = PERSON_SPECS.map(([person, years, projectCount, colleagueCount]) => ({
  ...person,
  kind: 'person',
  attrs: {
    startYm: `${2026 - years}-03`,
    hireYm: `${2026 - Math.max(1, years - 3)}-01`,
    careerYears: years,
    projectCount,
    colleagueCount,
    topSkills: HAS_SKILL[person.id] ?? [],
  },
}))

const SKILLS: GraphNode[] = Object.values(SKILL).map((skill) => ({
  ...skill,
  kind: 'skill',
  attrs: { category: SKILL_CATEGORY[skill.id] ?? '기타' },
}))

const edgeId = (source: string, type: GraphEdge['type'], target: string) =>
  `${source}-${type}-${target}`

const EDGES: GraphEdge[] = [
  ...PARTICIPATED.map(([source, target, role], index): GraphEdge => {
    const [, start, end] = PROJECT_SPECS.find(([project]) => project.id === target)!
    const techs = HAS_SKILL[source]?.slice(index % 2, (index % 2) + 1) ?? []
    return {
      id: edgeId(source, 'PARTICIPATED_IN', target),
      type: 'PARTICIPATED_IN',
      source,
      target,
      attrs: {
        roles: [role, ...(EXTRA_ROLES[`${source}-${target}`] ?? [])].map((name) => ROLE[name]),
        techs,
        start,
        end,
        periods: [{ start, end }],
        days: daysBetween(start, end),
        durationMonths: null,
        planned: false,
      },
    }
  }),
  ...Object.entries(HAS_SKILL).flatMap(([source, skills]) =>
    skills.map((skill, rank): GraphEdge => ({
      id: edgeId(source, 'HAS_SKILL', skill.id),
      type: 'HAS_SKILL',
      source,
      target: skill.id,
      attrs: { proficiency: rank === 0 ? '상' : '중', projectCount: 3 - rank, declared: true },
    })),
  ),
  ...PROJECT_SPECS.map(([project, , , programId, phase]): GraphEdge => ({
    id: edgeId(project.id, 'IN_PROGRAM', programId),
    type: 'IN_PROGRAM',
    source: project.id,
    target: programId,
    attrs: { phase },
  })),
  ...PROJECT_SPECS.map(([project, , , programId]): GraphEdge => {
    const [, , client] = programOf(programId)
    return {
      id: edgeId(project.id, 'FOR_CLIENT', client.id),
      type: 'FOR_CLIENT',
      source: project.id,
      target: client.id,
      attrs: {},
    }
  }),
]

export const MOCK_TALENT_GRAPH = subgraphSchema.parse({
  nodes: [...CLIENTS, ...PROGRAMS, ...PROJECTS, ...PEOPLE, ...SKILLS],
  edges: EDGES,
})
