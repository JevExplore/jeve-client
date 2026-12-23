import type { GraphNode, Person } from '../types'

/** 그래프 노드의 사람 — 결과 인물 목록에 없는 사람(펼쳐서 찾은 사람 등)을 목록 · 말풍선에 보일 때 */
export const personFromNode = (
  node: Extract<GraphNode, { kind: 'person' }>,
  roles: string[] = [],
): Person => ({
  id: node.id,
  name: node.name,
  years: node.attrs.careerYears,
  roles,
  phases: '',
  skills: node.attrs.topSkills.map((skill) => skill.name),
  projectCount: node.attrs.projectCount,
  colleagueCount: node.attrs.colleagueCount,
})

/** 시니어 (전문가) */
const levelLabel = (person: Person) => {
  if (!person.level) return ''
  return person.expert ? `${person.level} (전문가)` : person.level
}

/** 시니어 (전문가) · 31년 (연차 정보 없으면 '경력 10년' 또는 '프로젝트 N개') */
export const careerLabel = (person: Person) => {
  const level = levelLabel(person)
  if (level && person.years !== null) return `${level} · ${person.years}년`
  if (level) return level
  if (person.years !== null) return `경력 ${person.years}년`
  return `프로젝트 ${person.projectCount}개`
}

/** KEPLA 역할 · AA, 개발자 (사업명 없으면 '역할 · AA, 개발자', 역할 없으면 '') */
export const roleLabel = (person: Person, businessName: string) => {
  if (person.roles.length === 0) return ''
  const prefix = businessName ? `${businessName} 역할` : '역할'
  return `${prefix} · ${person.roles.join(', ')}`
}
