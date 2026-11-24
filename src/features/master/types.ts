/** 마스터 목록 종류 (skeleton/master 파일 8개) */
export type MasterType =
  'client' | 'project' | 'tech' | 'role' | 'domain' | 'job' | 'skillset' | 'program'

export const MASTER_TYPES: MasterType[] = [
  'client',
  'project',
  'tech',
  'role',
  'domain',
  'job',
  'skillset',
  'program',
]

export const MASTER_TYPE_LABEL: Record<MasterType, string> = {
  client: '고객사',
  project: '프로젝트',
  tech: '기술',
  role: '역할',
  domain: '도메인',
  job: '직무',
  skillset: '스킬셋',
  program: '사업 묶음',
}

/** 종류별 코드 앞글자 (S0151 = 기술 151번) */
export const MASTER_CODE_PREFIX: Record<MasterType, string> = {
  client: 'C',
  project: 'P',
  tech: 'S',
  role: 'R',
  domain: 'D',
  job: 'J',
  skillset: 'K',
  program: 'B',
}

/** 코드 번호 자릿수 (S0151 → 4자리) */
export const MASTER_CODE_DIGITS = 4

/** 별칭 사전이 있는 종류 (새 항목에 첫 별칭을 넣을 수 있음) */
export const HAS_ALIASES: MasterType[] = ['client', 'tech', 'role']

/** 마스터 한 줄 — 추가만 할 수 있고 고치거나 지울 수 없음 */
export interface MasterEntry {
  type: MasterType
  code: string
  name: string
  /** 분류 (기술 category, 역할 group, 고객사 도메인, 프로젝트 고객사 · 기간 …) */
  category: string
  /** 별칭 사전의 별칭 수 (고객사 · 기술 · 역할만) */
  aliasCount?: number
}

export interface NewMasterEntry {
  name: string
  category: string
  firstAlias?: string
}
