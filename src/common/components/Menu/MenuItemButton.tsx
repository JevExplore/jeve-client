import Icon from '@/common/components/Icon/Icon'
import { cn } from '@/common/utils/cn'

import type { MenuItem } from './Menu'

interface MenuItemButtonProps {
  item: MenuItem
  onSelect: () => void
}

/** Figma Menu / 고정 · 이름 변경 · 삭제 (227:3363) — 아이콘 + 글자 한 줄 */
export default function MenuItemButton({ item, onSelect }: MenuItemButtonProps) {
  const danger = item.tone === 'danger'

  return (
    <button
      type="button"
      role="menuitem"
      onClick={onSelect}
      className={cn(
        'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-body outline-none hover:bg-subtle focus-visible:bg-subtle',
        danger ? 'text-brand' : 'text-primary',
      )}
    >
      <Icon
        name={item.icon}
        size={16}
        className={danger ? 'text-icon-brand' : 'text-icon-default'}
      />
      <span className="truncate">{item.label}</span>
    </button>
  )
}
