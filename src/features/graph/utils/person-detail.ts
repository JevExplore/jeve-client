import type { Period, PersonDetail, ProjectHistory } from '../types'

/** 반도체MES팀 · PM · 직무등급 Master */
export const positionLabel = ({ team, job, grade }: PersonDetail) =>
  [team, job, grade && `직무등급 ${grade}`].filter(Boolean).join(' · ')

/** 경력 · 주 고객사 · 자격 (값이 있는 항목만) */
export const profileFacts = (detail: PersonDetail) => {
  const facts: Array<{ label: string; value: string }> = []
  const careerParts = [
    detail.years !== null ? `${detail.years}년` : null,
    detail.joined && detail.joinType ? `${detail.joined} ${detail.joinType} 입사` : detail.joined,
  ].filter(Boolean)
  if (careerParts.length > 0) {
    facts.push({ label: '경력', value: careerParts.join(' · ') })
  }
  facts.push({ label: '주 고객사', value: detail.clients.join(', ') || '없음' })
  if (detail.certificates.length > 0) {
    facts.push({ label: '자격', value: detail.certificates.join(', ') })
  }
  return facts
}

const formatMonth = (value: string | null) => (value ? value.replace('-', '.') : null)

export const formatPeriod = (period: Period | null) => {
  if (!period) return null
  const from = formatMonth(period.from)
  const to = formatMonth(period.to)
  if (from && to) return `${from} – ${to}`
  if (from) return `${from} – 진행 중`
  if (to) return `– ${to}`
  return null
}

/** P0948 · 2024.05 – 2025.06 · PM (입사 전·기간 미상·역할 누락 시 있는 값만 연결) */
export const projectMetaLabel = ({ code, period, role, inHouse }: ProjectHistory) =>
  [code ?? (inHouse === false ? '입사 전' : null), formatPeriod(period), role || null]
    .filter(Boolean)
    .join(' · ')

/** 프로젝트 줄 왼쪽 칸 — 사업 안에서는 단계(3차), 전체 이력에서는 시작 연도(2024) */
export const projectBadge = (project: ProjectHistory, byPhase: boolean) =>
  (byPhase && project.phase) ||
  project.period?.from?.slice(0, 4) ||
  (project.inHouse === false ? '입사전' : '이력')
