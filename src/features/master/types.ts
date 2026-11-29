import type { MasterType } from '@/api/masters'

export type { MasterType }

/** 마스터 종류 탭 순서 (서버 정렬 순서와 같음). 직무 · 스킬셋은 서버에 표가 없어서 없음 */
export const MASTER_TYPES: MasterType[] = ['client', 'project', 'tech', 'role', 'domain', 'program']

export const MASTER_TYPE_LABEL: Record<MasterType, string> = {
  client: '고객사',
  project: '프로젝트',
  tech: '기술',
  role: '역할',
  domain: '도메인',
  program: '사업 묶음',
}

/** 별칭 사전이 있는 종류 (새 항목에 첫 별칭을 넣을 수 있음) */
export const HAS_ALIASES: MasterType[] = ['client', 'tech', 'role']

/** 마스터 한 줄 — 추가만 할 수 있고 고치거나 지울 수 없음 */
export interface MasterEntry {
  type: MasterType
  code: string
  name: string
  /** 분류 (기술 category, 역할 group, 고객사 도메인, 프로젝트 고객사 · 기간 …). 도메인은 빈 문자열 */
  category: string
  /** 별칭 사전의 별칭 수 (고객사 · 기술 · 역할만, 나머지는 null) */
  aliasCount: number | null
}

export interface NewMasterEntry {
  name: string
  category: string
  firstAlias?: string
}
