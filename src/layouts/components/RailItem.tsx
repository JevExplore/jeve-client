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
}

const BASE =
  'flex size-10 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus'

/** 접힌 사이드바(레일)의 40px 아이콘 칸. 펼친 사이드바의 SidebarItem과 같은 색 규칙 */
export default function RailItem({ icon, label, to, end, onClick, emphasized }: RailItemProps) {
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
      aria-label={label}
      title={label}
      className={({ isActive }) =>
        cn(
          BASE,
          emphasized && 'bg-brand-subtle hover:bg-action-tonal',
          !emphasized && (isActive ? 'bg-brand-subtle' : 'hover:bg-subtle'),
        )
      }
    >
      {({ isActive }) => (
        <Icon
          name={icon}
          className={emphasized || isActive ? 'text-icon-brand' : 'text-icon-default'}
        />
      )}
    </NavLink>
  )
}
