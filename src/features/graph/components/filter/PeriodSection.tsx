import { useId } from 'react'

import { Icon } from '@/common/components'

import type { PeriodFilter } from '../../types'
import { hasPeriodFilter } from '../../utils/graph-filter'
import ToggleChip from '../shared/ToggleChip'

const PRESETS = [
  { label: '전체', years: null },
  { label: '최근 1년', years: 1 },
  { label: '최근 3년', years: 3 },
  { label: '최근 5년', years: 5 },
] as const

/** 최근 N년 — 현재 달 기준 N년 전 같은 달 ~ 현재 달 (미래에 시작하는 예정 이력은 빼게 끝도 현재 달로) */
function recentPeriod(years: number): PeriodFilter {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return { from: `${year - years}-${month}`, to: `${year}-${month}` }
}

function formatYm(ym: string) {
  return ym.replace('-', '.')
}

interface PeriodSectionProps {
  period: PeriodFilter
  years: number[]
  onChange: (period: PeriodFilter) => void
}

/**
 * 기간 필터 섹션 — 빠른 프리셋(전체 · 최근 1/3/5년) + 직접 시작/종료 연도 선택
 * 선택한 기간과 겹치는 프로젝트 · 사업 · 참여 이력만 남기고, 날짜 없는 이력은 유지
 */
export default function PeriodSection({ period, years, onChange }: PeriodSectionProps) {
  const titleId = useId()
  const active = hasPeriodFilter(period)
  const fromYear = period.from ? period.from.slice(0, 4) : ''
  const toYear = period.to ? period.to.slice(0, 4) : ''

  const presetMatches = (presetYears: number | null) => {
    if (presetYears === null) return !active
    const preset = recentPeriod(presetYears)
    return period.from === preset.from && period.to === preset.to
  }

  const pickPreset = (presetYears: number | null) => {
    onChange(presetYears === null ? { from: null, to: null } : recentPeriod(presetYears))
  }

  // 연도를 직접 고르면 양쪽 경계를 연 단위(1월 · 12월)로 맞춤 — 최근 N년 프리셋의 달이 남아 한 달만 조회되지 않게
  const fromBound = fromYear ? `${fromYear}-01` : null
  const toBound = toYear ? `${toYear}-12` : null

  const handleFromYear = (nextYear: string) => {
    const nextFrom = nextYear ? `${nextYear}-01` : null
    const nextTo = nextFrom && toBound && nextFrom > toBound ? `${nextYear}-12` : toBound
    onChange({ from: nextFrom, to: nextTo })
  }

  const handleToYear = (nextYear: string) => {
    const nextTo = nextYear ? `${nextYear}-12` : null
    const nextFrom = nextTo && fromBound && fromBound > nextTo ? `${nextYear}-01` : fromBound
    onChange({ from: nextFrom, to: nextTo })
  }

  // 직접 연도 드롭다운에 현재 선택된 연도가 빠져 있지 않도록 보장
  const optionYears = [
    ...new Set([
      ...years,
      ...(fromYear ? [Number(fromYear)] : []),
      ...(toYear ? [Number(toYear)] : []),
    ]),
  ]
    .filter((y) => Number.isInteger(y))
    .sort((a, b) => b - a)

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2.5">
      <h3 id={titleId} className="flex items-center gap-2 text-body-strong text-primary">
        <Icon name="calendar" size={14} className="shrink-0 text-secondary" />
        기간
      </h3>

      {optionYears.length === 0 ? (
        <p className="text-caption text-placeholder">기간 정보가 있는 프로젝트가 보이면 생겨요</p>
      ) : (
        <>
          <div
            role="group"
            aria-labelledby={titleId}
            className="flex flex-wrap items-center gap-1.5"
          >
            {PRESETS.map((preset) => (
              <ToggleChip
                key={preset.label}
                selected={presetMatches(preset.years)}
                onClick={() => pickPreset(preset.years)}
              >
                {preset.label}
              </ToggleChip>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <select
              aria-label="시작 연도"
              value={fromYear}
              onChange={(event) => handleFromYear(event.target.value)}
              className="h-8 min-w-0 flex-1 cursor-pointer rounded-sm border border-default bg-surface px-2 text-small text-primary transition-colors hover:border-strong focus-visible:outline-2 focus-visible:outline-focus"
            >
              <option value="">시작 전체</option>
              {optionYears.map((year) => (
                <option key={year} value={String(year)}>
                  {year}년
                </option>
              ))}
            </select>
            <span aria-hidden className="text-small text-placeholder">
              ~
            </span>
            <select
              aria-label="종료 연도"
              value={toYear}
              onChange={(event) => handleToYear(event.target.value)}
              className="h-8 min-w-0 flex-1 cursor-pointer rounded-sm border border-default bg-surface px-2 text-small text-primary transition-colors hover:border-strong focus-visible:outline-2 focus-visible:outline-focus"
            >
              <option value="">현재까지</option>
              {optionYears.map((year) => (
                <option key={year} value={String(year)}>
                  {year}년
                </option>
              ))}
            </select>
          </div>

          {active && (
            <p className="text-caption text-placeholder">
              {period.from ? formatYm(period.from) : '처음'} ~{' '}
              {period.to ? formatYm(period.to) : '현재'} · 날짜 없는 이력 포함
            </p>
          )}
        </>
      )}
    </section>
  )
}
