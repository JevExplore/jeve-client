import type { PersonDetail, ProjectHistory } from '../types'

/** 반도체MES팀 · PM · 직무등급 Master */
export const positionLabel = ({ team, job, grade }: PersonDetail) =>
  [team, job, grade && `직무등급 ${grade}`].filter(Boolean).join(' · ')

/** 경력 · 주 고객사 · 자격 (이름–값) */
export const profileFacts = (detail: PersonDetail) => [
  { label: '경력', value: `${detail.years}년 · ${detail.joined} ${detail.joinType} 입사` },
  { label: '주 고객사', value: detail.clients.join(', ') || '없음' },
  { label: '자격', value: detail.certificates.join(', ') || '없음' },
]

/** P0948 · 2024.05 – 2025.06 · PM */
export const projectMetaLabel = ({ code, period, role }: ProjectHistory) =>
  `${code} · ${period.from} – ${period.to} · ${role}`

/** 프로젝트 줄 왼쪽 칸 — 사업 안에서는 단계(3차), 전체 이력에서는 시작 연도(2024) */
export const projectBadge = (project: ProjectHistory, byPhase: boolean) =>
  (byPhase && project.phase) || project.period.from.slice(0, 4)
