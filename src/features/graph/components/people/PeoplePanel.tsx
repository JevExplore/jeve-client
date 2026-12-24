import { useId, useRef, type ComponentProps } from 'react'

import type {
  NearPerson,
  RefineChange,
  RelaxableCondition,
  SortOption,
  Suggestion,
} from '@/api/search'
import { cn } from '@/common/utils/cn'
import { RelaxConditions, relaxLabel, Suggestions } from '@/features/search'

import CompareBar from '../compare/CompareBar'
import ToggleChip from '../shared/ToggleChip'
import PeopleList from './PeopleList'

/** 결과가 준 버튼과 조건이 하나만 안 맞는 사람. 누르면 LLM 없이 다시 검색해 다음 단계로 붙음 */
export interface ResultButtons {
  orders: readonly SortOption[]
  suggestions: readonly Suggestion[]
  conditions: readonly RelaxableCondition[]
  near: readonly NearPerson[]
  /** asked는 답이 올 때까지 쓸 질문 이름 */
  onRefine: (change: RefineChange, asked: string) => void
  /** 답을 기다리는 중이거나 이어 물을 수 없는 결과 */
  disabled: boolean
}

interface PeoplePanelProps extends ComponentProps<typeof PeopleList> {
  buttons?: ResultButtons
  /** 화면이 기간을 좁혀 보는 중인지. 버튼의 인원은 전체 기간 기준이라 그렇다고 적거나 숨김 */
  inPeriod: boolean
  onOpenNear: (person: NearPerson) => void
  onCompare: () => void
}

/** 이보다 적게 보이면 더 좁히는 버튼을 안 보임 (서버 facets.FEW와 같은 값) */
const FEW = 5

/** 오른쪽 패널 · 결과 인물 — 정렬 기준, 목록, 그 아래에 결과를 좁히거나 넓히는 버튼 */
export default function PeoplePanel({
  buttons,
  inPeriod,
  onOpenNear,
  onCompare,
  ...list
}: PeoplePanelProps) {
  const sortId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  // 그래프에서 고른 대상으로 목록을 좁혀 보는 동안은 결과 전체에 대한 버튼을 숨김
  const shown = list.scope ? undefined : buttons
  const relax = shown !== undefined && shown.conditions.length > 0
  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      className={cn('flex flex-col gap-3 outline-none', !relax && 'min-h-0 flex-1')}
    >
      {shown && shown.orders.length > 0 && (
        <div role="group" aria-labelledby={sortId} className="flex shrink-0 flex-wrap gap-1.5">
          <span id={sortId} className="sr-only">
            정렬 기준
          </span>
          {shown.orders.map(({ key, label, selected }) => (
            <ToggleChip
              key={key}
              selected={selected}
              disabled={shown.disabled}
              onClick={() => {
                if (!selected)
                  shown.onRefine(
                    { order: key },
                    label.endsWith('순') ? `${label}으로 보기` : `${label} 보기`,
                  )
              }}
              className="px-2.5 py-1 text-small-medium disabled:opacity-50"
            >
              {label}
            </ToggleChip>
          ))}
        </div>
      )}
      <PeopleList {...list} fit={relax} />
      <CompareBar
        selection={list.compared}
        onCompare={onCompare}
        onEmptied={() => panelRef.current?.focus({ preventScroll: true })}
      />
      {shown &&
        (relax ? (
          <RelaxConditions
            conditions={shown.conditions}
            near={shown.near}
            empty={false}
            allPeriod={inPeriod}
            onRelax={(condition) =>
              shown.onRefine({ remove: condition.key }, relaxLabel(condition))
            }
            onOpenPerson={onOpenNear}
            disabled={shown.disabled}
            className="shrink-0 rounded-none border-0 border-t pt-3"
          />
        ) : (
          list.people.length >= FEW && (
            <Suggestions
              suggestions={shown.suggestions}
              onPick={({ key, label }) => shown.onRefine({ add: key }, `${label}만 보기`)}
              hideTotals={inPeriod}
              disabled={shown.disabled}
              className="shrink-0 border-t border-subtle pt-3"
            />
          )
        ))}
    </div>
  )
}
