import { NavLink } from 'react-router'

import { Icon, type IconName } from '@/common/components'
import { cn } from '@/common/utils/cn'

interface RailItemProps {
  icon: IconName
  /** 아이콘만 보이므로 스크린리더 이름과 마우스 올렸을 때 툴팁으로 씀 */
  label: string
  /** 있으면 링크, 없으면 onClick 버튼 */
  to?: string
  end?: boolean
  onClick?: () => void
  /** 새 질문처럼 늘 강조하는 항목 */
  emphasized?: boolean
  /** 있으면 아이콘 오른쪽 위에 개수 배지 (예: 검토 대기). 0이면 안 그림 */
  count?: number
}

/** 99 넘으면 99+ (40px 칸에 들어가게) */
const countText = (count: number) => (count > 99 ? '99+' : String(count))

const BASE =
  'flex size-10 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus'

/** 접힌 사이드바(레일)의 40px 아이콘 칸. 펼친 사이드바의 SidebarItem과 같은 색 규칙 */
export default function RailItem({
  icon,
  label,
  to,
  end,
  onClick,
  emphasized,
  count,
}: RailItemProps) {
  const badge = count !== undefined && count > 0
  // 아이콘만 보이니 개수도 이름에 넣음
  const name = badge ? `${label} ${count}건` : label
  if (!to) {
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={onClick}
        className={cn(BASE, 'hover:bg-subtle')}
      >
        <Icon name={icon} className="text-icon-default" />
      </button>
    )
  }

  return (
    <NavLink
      to={to}
      end={end}
      aria-label={name}
      title={name}
      className={({ isActive }) =>
        cn(
          BASE,
          'relative',
          emphasized && 'bg-action-primary text-on-brand hover:bg-action-primary-hover',
          !emphasized && (isActive ? 'bg-chip-selected' : 'hover:bg-subtle'),
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            name={icon}
            className={
              emphasized
                ? 'text-icon-on-brand'
                : isActive
                  ? 'text-icon-primary'
                  : 'text-icon-default'
            }
          />
          {badge && (
            // 칸(40px) 안쪽 오른쪽 위. 밖으로 나가면 레일 nav(overflow-y-auto)에 가로 스크롤이 생김
            <span
              aria-hidden
              className="absolute top-0 right-0 min-w-4.5 rounded-full bg-brand px-1 text-center text-caption-strong text-on-brand"
            >
              {countText(count)}
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}
