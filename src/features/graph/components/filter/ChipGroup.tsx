import ToggleChip from '../shared/ToggleChip'

interface ChipGroupProps<T extends string> {
  options: readonly T[]
  /** 비어 있으면 '전체' */
  selected: T[]
  onChange: (selected: T[]) => void
  'aria-label': string
}

/** '전체' + 여러 개를 고르는 칩 묶음 (역할 · 연차). 다 끄면 다시 '전체' */
export default function ChipGroup<T extends string>({
  options,
  selected,
  onChange,
  'aria-label': ariaLabel,
}: ChipGroupProps<T>) {
  const toggle = (option: T) =>
    onChange(
      selected.includes(option) ? selected.filter((s) => s !== option) : [...selected, option],
    )

  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-1.5">
      <ToggleChip selected={selected.length === 0} onClick={() => onChange([])}>
        전체
      </ToggleChip>
      {options.map((option) => (
        <ToggleChip
          key={option}
          selected={selected.includes(option)}
          onClick={() => toggle(option)}
        >
          {option}
        </ToggleChip>
      ))}
    </div>
  )
}
