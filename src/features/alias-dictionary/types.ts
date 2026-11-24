/** 사전 종류 (사전 파일 client · tech · role.json) */
export type DictionaryType = 'client' | 'tech' | 'role'

export const DICTIONARY_TYPE_LABEL: Record<DictionaryType, string> = {
  client: '고객사',
  tech: '기술',
  role: '역할',
}

/** 사전 한 줄 — 표준 코드 · 이름은 마스터 데이터, 별칭만 여기서 관리 */
export interface DictionaryEntry {
  type: DictionaryType
  code: string
  name: string
  /** 마스터 분류 (기술 category, 역할 group, 고객사 도메인) */
  category: string
  aliases: string[]
}

/** 검토에서 들어와 아직 저장하지 않은 별칭 */
export interface PendingAlias {
  code: string
  text: string
  /** 들어온 검토 항목 (예: V0002-015) */
  fromReview: string
}
