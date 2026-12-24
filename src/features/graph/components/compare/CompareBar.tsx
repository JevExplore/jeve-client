import type { MouseEvent } from 'react'

import { Button, Icon } from '@/common/components'

import {
  COMPARE_MAX,
  COMPARE_MIN,
  type ComparedPerson,
  type CompareSelection,
} from '../../hooks/useCompareSelection'

interface CompareBarProps {
  selection: CompareSelection
  onCompare: () => void
  /** 담은 사람을 다 빼서 이 막대가 사라지기 직전. 누르던 버튼에 있던 포커스를 옮길 곳 */
  onEmptied: () => void
}

/** 결과 인물 목록 아래 — 비교에 담은 사람과 비교하기. 아무도 안 담았으면 안 보임 */
export default function CompareBar({ selection, onCompare, onEmptied }: CompareBarProps) {
  const { people, full, blocked, toggle, clear } = selection
  if (people.length === 0) return null
  /** 뺀 이름은 사라지므로 포커스를 옆 이름으로 */
  const remove = (event: MouseEvent<HTMLButtonElement>, person: ComparedPerson) => {
    const item = event.currentTarget.parentElement
    const beside = item?.nextElementSibling ?? item?.previousElementSibling
    if (beside) beside.querySelector('button')?.focus()
    else onEmptied()
    toggle(person)
  }
  return (
    <section
      aria-label="비교할 인물"
      className="flex shrink-0 flex-col gap-2 border-t border-subtle pt-3"
    >
      <div className="flex items-center justify-between gap-2">
        <p role="status" className="text-caption text-secondary tabular-nums">
          {people.length < COMPARE_MIN
            ? '한 명 더 고르면 비교할 수 있어요'
            : blocked
              ? '다 찼어요. 먼저 한 명을 빼 주세요'
              : full
                ? `${COMPARE_MAX}명까지 비교할 수 있어요`
                : `${people.length}명 담음`}
        </p>
        <button
          type="button"
          onClick={() => {
            onEmptied()
            clear()
          }}
          className="shrink-0 rounded-sm px-1.5 py-0.5 text-caption-strong text-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-focus"
        >
          모두 빼기
        </button>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {people.map((person) => (
          <li key={person.id}>
            <button
              type="button"
              aria-label={`${person.name} 비교에서 빼기`}
              onClick={(event) => remove(event, person)}
              className="flex items-center gap-1 rounded-full bg-chip-selected py-1 pr-1.5 pl-2.5 text-small-medium text-primary transition-colors focus-visible:outline-2 focus-visible:outline-focus"
            >
              {person.name}
              <Icon name="x" size={12} />
            </button>
          </li>
        ))}
      </ul>
      <Button size="small" disabled={people.length < COMPARE_MIN} onClick={onCompare}>
        비교하기
      </Button>
    </section>
  )
}
