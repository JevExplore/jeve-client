import { NavLink } from 'react-router'

import Icon from '@/common/components/Icon/Icon'
import type { IconName } from '@/common/components/Icon/icons'
import { cn } from '@/common/utils/cn'

interface SidebarItemProps {
  to: string
  icon: IconName
  label: string
  /** 있으면 오른쪽에 개수 배지 (예: 검토 대기 23) */
  count?: number
  /** 하위 주소에서는 선택 표시를 하지 않음 (홈처럼 다른 메뉴의 상위 주소일 때) */
  end?: boolean
}

/** Figma Sidebar Item — State: Default / Active, 40px 높이 */
export default function SidebarItem({ to, icon, label, count, end }: SidebarItemProps) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex h-10 items-center gap-2.5 rounded-md px-3 transition-colors focus-visible:outline-2 focus-visible:outline-focus',
          isActive ? 'bg-chip-selected' : 'hover:bg-subtle',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon name={icon} className={isActive ? 'text-icon-primary' : 'text-icon-default'} />
          <span
            className={cn(
              'min-w-0 flex-1 truncate',
              isActive ? 'text-label-strong text-primary' : 'text-label-nav text-primary',
            )}
          >
            {label}
          </span>
          {count !== undefined && (
            <span
              className={cn(
                'shrink-0 rounded-full border px-1.75 py-px text-caption-strong',
                isActive
                  ? 'border-subtle bg-surface text-primary'
                  : 'border-transparent bg-subtle text-secondary',
              )}
            >
              {count}
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}
