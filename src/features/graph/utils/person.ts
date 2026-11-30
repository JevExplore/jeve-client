import type { Person } from '../types'

/** 시니어 (전문가) */
const levelLabel = (person: Person) => (person.expert ? `${person.level} (전문가)` : person.level)

/** 시니어 (전문가) · 31년 */
export const careerLabel = (person: Person) => `${levelLabel(person)} · ${person.years}년`

/** KEPLA 역할 · AA, 개발자 */
export const roleLabel = (person: Person, businessName: string) =>
  `${businessName} 역할 · ${person.roles.join(', ')}`
