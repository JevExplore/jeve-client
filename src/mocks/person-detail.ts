import type { PersonDetail, ProjectHistory } from '@/features/graph/types'

import { MOCK_TALENT_GRAPH } from './talent-graph'

// TODO: 인물 API가 나오면 교체 — 그래프(talent-graph)의 참여 · 기술 관계에 인사 정보를 덧붙인 예시
// 박성진은 Figma User1 / Main – 인물 상세 모달 (96:812) 예시

type Profile = Pick<
  PersonDetail,
  'team' | 'job' | 'grade' | 'years' | 'joined' | 'joinType' | 'clients' | 'certificates' | 'skills'
>

const PROFILES: Record<string, Profile> = {
  'u-park-sj': {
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
  'u-hong-jy': {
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
  'u-lee-sj': {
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
  'u-heo-km': {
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
  'u-kim-sm': {
    team: '제조DT팀',
    job: 'AA',
    years: 15,
    joined: '2014.02',
    joinType: '경력',
    clients: ['SK하이닉스', '국민연금공단'],
    certificates: ['AWS Solutions Architect'],
    skills: ['Spring Boot', 'React', '아키텍처 설계'],
  },
  'u-jin-th': {
    team: '데이터플랫폼팀',
    job: '개발자',
    years: 9,
    joined: '2017.01',
    joinType: '신입',
    clients: ['SK하이닉스', 'SK텔레콤'],
    certificates: ['빅데이터분석기사'],
    skills: ['Python', 'Airflow', 'Spark'],
  },
  'u-lee-sh': {
    team: '반도체MES팀',
    job: 'BA',
    years: 7,
    joined: '2022.01',
    joinType: '경력',
    clients: ['SK하이닉스'],
    certificates: ['SQLD'],
    skills: ['요구사항 분석', 'SQL', '업무 프로세스 설계'],
  },
  'u-kim-hj': {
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
  'p-0768': 'SKHy 22년 KEPLA 수요 공급 계획 고도화 1차',
  'p-0871': 'SK하이닉스 KEPLA 수요 공급 계획 고도화 2차',
  'p-0948': 'KEPLA 프로젝트 3차',
  'p-0700': 'SOFA 통합전환 프로젝트',
  'p-0233': 'SKT 차세대 Billing 구축',
  'p-0412': 'NPS 급여심사 고도화',
}

const nodeById = new Map(MOCK_TALENT_GRAPH.nodes.map((n) => [n.id, n]))
const { edges } = MOCK_TALENT_GRAPH

/** 프로젝트 → 사업 id */
const businessOf = (projectId: string) =>
  edges.find((e) => e.type === 'PHASE_OF' && e.source === projectId)?.target

/** 2022.01 – 2022.12 → { from, to } (형식이 다르면 null) */
function periodOf(caption = '') {
  const match = caption.match(/^(\d{4}\.\d{2}) – (\d{4}\.\d{2})$/)
  return match ? { from: match[1], to: match[2] } : null
}

/** 프로젝트마다 쓴 기술 — 보유 기술을 돌려 가며 두 개씩 (줄마다 같은 기술만 반복되지 않게) */
const skillsAt = (skills: string[], index: number) =>
  [...new Set([skills[index % skills.length], skills[(index + 1) % skills.length]])].filter(Boolean)

function projectsOf(personId: string, skills: string[]): ProjectHistory[] {
  return edges
    .filter((e) => e.type === 'PARTICIPATED' && e.source === personId)
    .flatMap((edge) => {
      const project = nodeById.get(edge.target)
      const period = periodOf(project?.caption)
      if (!project || !period) return []
      return [
        {
          id: project.id,
          code: project.code ?? '',
          name: project.name,
          phase: project.name.match(/(\d+차)$/)?.[1],
          period,
          role: edge.role ?? '',
          skills: [],
          sourceName: SOURCE_NAMES[project.id] ?? project.name,
        },
      ]
    })
    .sort((a, b) => b.period.from.localeCompare(a.period.from))
    .map((project, index) => ({ ...project, skills: skillsAt(skills, index) }))
}

/** 같은 사업 결과에 든 까닭 — 단계 · 역할 · 원천 이름이 달라도 한 사업으로 묶었다는 설명 */
function reasonOf(projects: ProjectHistory[], businessName: string, businessCode: string) {
  if (projects.length === 0) return undefined
  const phases = [...projects].reverse()
  const roles = [...new Set(phases.map((p) => p.role))].join(', ')
  const where = phases.map((p) => `${p.phase ?? p.name}(${p.period.from.slice(0, 4)})`).join(' · ')
  const joined =
    phases.length > 1
      ? `${businessName} ${where}에 모두 참여해 ${roles} 역할을 맡았어요.`
      : `${businessName} ${where}에 참여해 ${roles} 역할을 맡았어요.`

  // 원천 이름이 정규화한 이름과 다른 것만 예로 듦
  const renamed = [
    ...new Set(phases.filter((p) => p.sourceName !== p.name).map((p) => p.sourceName)),
  ]
  if (renamed.length === 0) return joined
  const examples = [renamed[0], renamed.at(-1)]
    .filter((name, i, list) => name && list.indexOf(name) === i)
    .map((name) => `'${name}'`)
    .join(', ')
  return `${joined} 원천 이력에는 ${examples}처럼 이름이 다르게 적혀 있지만, 같은 사업(${businessCode})으로 묶어서 찾았어요.`
}

/** 결과 인물 한 명의 상세 (없는 사람이면 null) */
export function mockPersonDetail(personId: string, businessCode: string): PersonDetail | null {
  const node = nodeById.get(personId)
  const profile = PROFILES[personId]
  const business = MOCK_TALENT_GRAPH.nodes.find(
    (n) => n.kind === 'business' && n.code === businessCode,
  )
  if (!node || !profile || !business) return null

  const history = projectsOf(personId, profile.skills)
  const businessProjects = history.filter((p) => businessOf(p.id) === business.id)

  return {
    id: personId,
    name: node.name,
    employeeNo: node.code ?? '',
    ...profile,
    reason: reasonOf(businessProjects, business.name, businessCode),
    businessProjects,
    history,
  }
}
