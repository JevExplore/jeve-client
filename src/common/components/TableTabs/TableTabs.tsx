import type { ReactNode } from 'react'

import Tabs, { type TabOption } from '../Tabs/Tabs'

interface TableTabsProps<T extends string> {
  options: TabOption<T>[]
  value: T
  onChange: (value: T) => void
  'aria-label': string
  /** 처음 불러오는 중 · 못 받았을 때 — 모양만 보이고 누를 수 없음 */
  disabled?: boolean
  /** 탭 줄 오른쪽 (필터 · 평균 확신도 등) */
  children?: ReactNode
}

/**
 * 관리자 표 위 탭 줄 — 다섯 표(검토 대기 · 수정 요청 · 별칭 사전 · 마스터 · 처리 내역)가 같이 씀.
 * 밑줄 탭 + 개수, 아래 줄은 표 카드(TABLE_CARD px-4) 폭 가득. 필터는 같은 줄 오른쪽
 */
export default function TableTabs<T extends string>({
  options,
  value,
  onChange,
  'aria-label': ariaLabel,
  disabled = false,
  children,
}: TableTabsProps<T>) {
  return (
    <div inert={disabled} className="-mx-4 mb-3 flex items-end gap-2 border-b border-subtle px-4">
      {/* 관리자 표는 늘 개수 배지를 보임. 아직 모르면 '–' (표마다 배지가 있다 없다 하지 않게) */}
      <Tabs
        aria-label={ariaLabel}
        className={children ? 'shrink-0' : undefined}
        options={options.map((option) => ({ ...option, count: option.count ?? null }))}
        value={value}
        onChange={onChange}
      />
      {/* 폭이 모자라면 탭은 그대로 두고 필터 버튼 글자가 말줄임으로 줄어듦.
          탭 높이(36px) 안에 들어가게 위에 붙이고 탭 글자와 가운데를 맞춤 — 필터가 있어도 없는 표와 탭 줄 높이가 같음 */}
      {children && (
        <div className="-mt-0.75 ml-auto flex min-w-0 items-center gap-2 self-start [&>button]:min-w-0 [&>button]:shrink!">
          {children}
        </div>
      )}
    </div>
  )
}
