import { useRef, useState } from 'react'

import { Menu } from '@/common/components'

import ToggleChip from '../shared/ToggleChip'

interface ClientChipsProps {
  selected: string[]
  /** '+ 추가'에서 고를 수 있는 고객사 */
  options: string[]
  onChange: (selected: string[]) => void
}

/** 고른 고객사 칩 (누르면 뺌) + '+ 추가' 메뉴 (Figma 고객사 82:424) */
export default function ClientChips({ selected, options, onChange }: ClientChipsProps) {
  const addRef = useRef<HTMLButtonElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const remaining = options.filter((o) => !selected.includes(o))

  return (
    <div role="group" aria-label="고객사" className="flex flex-wrap gap-1.5">
      {selected.map((client) => (
        <ToggleChip
          key={client}
          selected
          aria-label={`${client} 빼기`}
          title="누르면 빠져요"
          onClick={() => onChange(selected.filter((c) => c !== client))}
        >
          {client}
        </ToggleChip>
      ))}
      {remaining.length > 0 && (
        <ToggleChip
          ref={addRef}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          + 추가
        </ToggleChip>
      )}
      {menuOpen && (
        <Menu
          anchorRef={addRef}
          aria-label="고객사 추가"
          onClose={() => setMenuOpen(false)}
          items={remaining.map((client) => ({
            label: client,
            icon: 'plus',
            onSelect: () => onChange([...selected, client]),
          }))}
        />
      )}
    </div>
  )
}
