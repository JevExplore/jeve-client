import type { Person } from '../types'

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
