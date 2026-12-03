import Icon from '@/common/components/Icon/Icon'
import { cn } from '@/common/utils/cn'

import type { MenuItem } from './Menu'

interface MenuItemButtonProps {
  item: MenuItem
  onSelect: () => void
}

/** Figma Menu / 고정 · 이름 변경 · 삭제 (227:3363) — 아이콘 + 글자 한 줄 */
export default function MenuItemButton({ item, onSelect }: MenuItemButtonProps) {
  const danger = item.tone === 'danger' && !item.disabled

  return (
    <button
      type="button"
      role="menuitem"
      // disabled 대신 aria-disabled: 키보드로 지나갈 수 있고 스크린리더가 '사용 불가'로 읽음
      aria-disabled={item.disabled || undefined}
      onClick={onSelect}
      className={cn(
        'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-body outline-none focus-visible:bg-subtle',
        item.disabled ? 'cursor-not-allowed text-disabled' : 'hover:bg-subtle',
        !item.disabled && (danger ? 'text-brand' : 'text-primary'),
      )}
    >
      {item.icon ? (
        <Icon
          name={item.icon}
          size={16}
          className={
            item.disabled ? 'text-disabled' : danger ? 'text-icon-brand' : 'text-icon-default'
          }
        />
      ) : (
        <span aria-hidden className="size-4 shrink-0" />
      )}
      <span className="truncate">{item.label}</span>
      {item.hint && <span className="ml-auto shrink-0 text-small text-disabled">{item.hint}</span>}
    </button>
  )
}
