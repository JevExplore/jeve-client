import {
  edgeRoles,
  type GraphNode,
  type PersonDetail,
  type ProjectHistory,
} from '@/features/graph/types'

import { MOCK_TALENT_GRAPH } from './talent-graph'

// TODO: 인물 API가 나오면 교체 — 그래프(talent-graph)의 참여 · 기술 관계에 인사 정보를 덧붙인 예시
// 박성진은 Figma User1 / Main – 인물 상세 모달 (96:812) 예시

type Profile = Pick<
  PersonDetail,
  'team' | 'job' | 'grade' | 'years' | 'joined' | 'joinType' | 'clients' | 'certificates' | 'skills'
>

const PROFILES: Record<string, Profile> = {
  V0011: {
    team: '반도체MES팀',
    job: 'PM',
    grade: 'Master',
    years: 31,
    joined: '2003.09',
    joinType: '경력',
    clients: ['SK하이닉스', 'SK이노베이션'],
    certificates: ['정보시스템감리사', 'ITIL Foundation'],
    skills: ['프로젝트 계획 수립', '프로젝트 관리 및 통제', '프로젝트 소통관리'],
  },
  V0024: {
    team: '반도체MES팀',
    job: 'PL',
    grade: 'Expert',
    years: 28,
    joined: '1998.03',
    joinType: '신입',
    clients: ['SK하이닉스', 'SK텔레콤'],
    certificates: ['정보처리기술사'],
    skills: ['Java', 'SQL 성능개선', 'Oracle'],
  },
  V0031: {
    team: '반도체MES팀',
    job: 'PL',
    grade: 'Expert',
    years: 28,
    joined: '2000.07',
    joinType: '경력',
    clients: ['SK하이닉스'],
    certificates: ['정보처리기사'],
    skills: ['React', 'GitLab', '화면 설계'],
  },
  V0047: {
    team: '제조DT팀',
    job: '개발자',
    grade: 'Advanced',
    years: 23,
    joined: '2006.01',
    joinType: '경력',
    clients: ['SK하이닉스', 'SK에너지'],
    certificates: ['정보처리기사'],
    skills: ['TypeScript', 'Java', 'Node.js'],
  },
  V0063: {
    team: '제조DT팀',
    job: 'AA',
    years: 15,
    joined: '2014.02',
    joinType: '경력',
    clients: ['SK하이닉스', '국민연금공단'],
    certificates: ['AWS Solutions Architect'],
    skills: ['Spring Boot', 'React', '아키텍처 설계'],
  },
  V0102: {
    team: '데이터플랫폼팀',
    job: '개발자',
    years: 9,
    joined: '2017.01',
    joinType: '신입',
    clients: ['SK하이닉스', 'SK텔레콤'],
    certificates: ['빅데이터분석기사'],
    skills: ['Python', 'Airflow', 'Spark'],
  },
  V0128: {
    team: '반도체MES팀',
    job: 'BA',
    years: 7,
    joined: '2022.01',
    joinType: '경력',
    clients: ['SK하이닉스'],
    certificates: ['SQLD'],
    skills: ['요구사항 분석', 'SQL', '업무 프로세스 설계'],
  },
  V0177: {
    team: '제조DT팀',
    job: '개발자',
    years: 4,
    joined: '2022.01',
    joinType: '신입',
    clients: ['SK하이닉스'],
    certificates: [],
    skills: ['React', 'TypeScript'],
  },
}

/** 원천 이력에 적힌 프로젝트 이름 (정규화 전) */
const SOURCE_NAMES: Record<string, string> = {
  P0768: 'SKHy 22년 KEPLA 수요 공급 계획 고도화 1차',
  P0871: 'SK하이닉스 KEPLA 수요 공급 계획 고도화 2차',
  P0948: 'KEPLA 프로젝트 3차',
  P0700: 'SOFA 통합전환 프로젝트',
  P0233: 'SKT 차세대 Billing 구축',
  P0412: 'NPS 급여심사 고도화',
}

const nodeById = new Map(MOCK_TALENT_GRAPH.nodes.map((n) => [n.id, n]))
const { edges } = MOCK_TALENT_GRAPH

/** 프로젝트 → 사업 id */
const programOf = (projectId: string) =>
  edges.find((e) => e.type === 'IN_PROGRAM' && e.source === projectId)?.target

/** 그래프 연월(2022-01) → 화면 연월(2022.01) */
const toYearMonth = (ym: string | null) => ym?.replace('-', '.') ?? null

/** 프로젝트 기간 { from, to } (기간을 모르면 null) */
function periodOf(project: GraphNode | undefined) {
  if (project?.kind !== 'project') return null
  const from = toYearMonth(project.attrs.start)
  const to = toYearMonth(project.attrs.end)
  return from && to ? { from, to } : null
}

/** 프로젝트마다 쓴 기술 — 보유 기술을 돌려 가며 두 개씩 (줄마다 같은 기술만 반복되지 않게) */
const skillsAt = (skills: string[], index: number) =>
  [...new Set([skills[index % skills.length], skills[(index + 1) % skills.length]])].filter(Boolean)

function projectsOf(personId: string, skills: string[]): ProjectHistory[] {
  return edges
    .filter((e) => e.type === 'PARTICIPATED_IN' && e.source === personId)
    .flatMap((edge) => {
      const project = nodeById.get(edge.target)
      const period = periodOf(project)
      if (!project || !period) return []
      return [
        {
          id: project.id,
          code: project.id,
          name: project.name,
          phase:
            project.kind === 'project' && project.attrs.phase !== null
              ? `${project.attrs.phase}차`
              : undefined,
          period,
          role: edgeRoles(edge).join(', '),
          skills: [],
          sourceName: SOURCE_NAMES[project.id] ?? project.name,
        },
      ]
    })
    .sort((a, b) => b.period.from.localeCompare(a.period.from))
    .map((project, index) => ({ ...project, skills: skillsAt(skills, index) }))
}

/** 결과 인물 한 명의 상세 (없는 사람이면 null) */
export function mockPersonDetail(personId: string, programCode: string): PersonDetail | null {
  const node = nodeById.get(personId)
  const profile = PROFILES[personId]
  const program = MOCK_TALENT_GRAPH.nodes.find((n) => n.kind === 'program' && n.id === programCode)
  if (!node || !profile || !program) return null

  const history = projectsOf(personId, profile.skills)
  const businessProjects = history.filter((p) => programOf(p.id) === program.id)

  return {
    id: personId,
    name: node.name,
    employeeNo: node.id,
    ...profile,
    businessProjects,
    history,
  }
}
