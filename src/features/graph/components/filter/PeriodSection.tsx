import { Icon } from '@/common/components'

import type { PeriodFilter } from '../../types'
import type { PeriodStatus } from '../SearchResultView'
import { hasPeriodFilter, recentPeriod } from '../../utils/graph-filter'
import ToggleChip from '../shared/ToggleChip'
import FilterSection from './FilterSection'

const PRESETS = [
  { label: '전체', years: null },
  { label: '최근 1년', years: 1 },
  { label: '최근 3년', years: 3 },
  { label: '최근 5년', years: 5 },
] as const

/** 2018-06 → 2018.06 */
const formatMonth = (ym: string | null) => (ym === null ? null : ym.replace('-', '.'))

interface PeriodSectionProps {
  period: PeriodFilter
  years: number[]
  onChange: (period: PeriodFilter) => void
  /** 서버 기간 결과 상태 (#268). 없으면 예전처럼 화면에서 거르는 기간 */
  status?: PeriodStatus
}

/**
 * 기간 필터 섹션 — 빠른 프리셋(전체 · 최근 1/3/5년) + 직접 시작/종료 연도 선택
 * 선택한 기간과 겹치는 프로젝트 · 사업 · 참여 이력만 남기고, 날짜 없는 이력은 유지
 * 서버 기간 결과가 있으면 프리셋은 그 결과로, 직접 고른 연도는 서버에 다시 요청한 결과로 바뀜 (#268)
 * 기간 필터를 못 쓰는 결과(참여 조건 없는 질문 등)는 고르는 칸 대신 안내만
 */
export default function PeriodSection({ period, years, onChange, status }: PeriodSectionProps) {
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

  // 직접 고른 쪽만 연 단위(1월 · 12월)로 맞추고, 반대편은 그대로 둠 — 질문에서 온 기간(예: 2018-06 ~ 2018-09)의 달이
  // 한쪽 연도만 바꿔도 바뀌지 않게. 범위가 뒤집힐 때만 반대편을 같은 해로 맞춤
  const handleFromYear = (nextYear: string) => {
    const nextFrom = nextYear ? `${nextYear}-01` : null
    const nextTo = nextFrom && period.to && nextFrom > period.to ? `${nextYear}-12` : period.to
    onChange({ from: nextFrom, to: nextTo })
  }

  const handleToYear = (nextYear: string) => {
    const nextTo = nextYear ? `${nextYear}-12` : null
    const nextFrom = nextTo && period.from && period.from > nextTo ? `${nextYear}-01` : period.from
    onChange({ from: nextFrom, to: nextTo })
  }

  // 연 단위(1월 · 12월)가 아닌 경계가 있는지 — 있으면 연도 칸 아래에 실제 범위를 보임
  const monthBounded =
    (period.from !== null && !period.from.endsWith('-01')) ||
    (period.to !== null && !period.to.endsWith('-12'))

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
    <FilterSection
      title="기간"
      mark={<Icon name="calendar" size={14} className="shrink-0 text-secondary" />}
    >
      {(titleId) =>
        status?.unavailable ? (
          <p className="text-caption text-placeholder">{status.unavailable}</p>
        ) : // 그래프에 날짜 있는 항목이 없으면 기본 기간(최근 5년)이 걸려 있어도 거를 게 없어서 안내만
        years.length === 0 ? (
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
                className="h-8 min-w-0 flex-1 cursor-pointer rounded-sm border border-default bg-surface px-2 text-small text-primary transition-colors hover:border-strong focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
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
                className="h-8 min-w-0 flex-1 cursor-pointer rounded-sm border border-default bg-surface px-2 text-small text-primary transition-colors hover:border-strong focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
              >
                <option value="">현재까지</option>
                {optionYears.map((year) => (
                  <option key={year} value={String(year)}>
                    {year}년
                  </option>
                ))}
              </select>
            </div>
            {monthBounded && (
              // 질문에서 온 기간처럼 달까지 정해져 있으면 연도 칸만으론 안 보여서 실제 범위를 적어 둠
              <p className="text-caption text-secondary">
                적용 기간 {formatMonth(period.from) ?? '처음'} ~ {formatMonth(period.to) ?? '현재'}
              </p>
            )}
            {status?.loading && (
              <p role="status" className="text-caption text-secondary">
                고른 기간 결과를 불러오고 있어요…
              </p>
            )}
            {status?.notice && (
              <p role="alert" className="text-caption text-secondary">
                {status.notice}
              </p>
            )}
          </>
        )
      }
    </FilterSection>
  )
}
