import type { RelaxableCondition } from '@/api/search'

/** 조건을 풀어 다시 검색하는 버튼에 적는 말. broader가 있으면 빼는 대신 그 도메인으로 넓힘 */
export const relaxLabel = ({ label, broader }: RelaxableCondition) =>
  broader ? `${label} 대신 ${broader} 전체로 보기` : `${label} 빼고 보기`
