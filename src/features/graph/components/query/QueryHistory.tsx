import { useLayoutEffect, useRef } from 'react'

import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'
import { formatTime } from '@/common/utils/date'

/** 질문 기록 한 줄 (처음 검색 · 후속 질문) */
export interface HistoryEntry {
  question: string
  /** 몇 명 · 누구 (처음 검색은 몇 명 · 검색 기준) */
  summary: string
  /** 맞는 사람이 없음 (점을 회색으로) */
  empty: boolean
  /** 물은 시각을 모르면 null (다시 연 기록의 이전 질문) */
  at: Date | null
  /** 고를 수 없는 줄 (다시 연 기록의 이전 질문 — 결과가 저장되지 않음) */
  unavailable?: boolean
  /** 들여쓸 칸 수 (지난 질문에서 갈라질 때마다 하나씩) */
  depth?: number
  /** 다른 질문에서 갈라진 줄이면 그 질문 */
  branchedFrom?: string | null
}

/** 여러 번 갈라져도 질문이 보이게 들여쓰기는 여기까지 */
const DEPTH_MAX = 4

/** 지금 보는 결과가 아닌 줄은 오래될수록 옅게 (Figma 터미널 로그 Turn 85 · 65 · 45%) */
const FADE = ['', 'opacity-85', 'opacity-65', 'opacity-45']

interface QueryHistoryProps {
  id: string
  open: boolean
  entries: HistoryEntry[]
  /** 지금 그래프가 보여 주는 줄 (펼치거나 골라서 어느 기록과도 다르면 null) */
  current: number | null
  onPick: (index: number) => void
  onClose: () => void
  className?: string
}

/**
 * Figma Chat History · 터미널 로그 (484:7206) — 후속 질문 입력창 위로 떠오르는 질문 기록
 * 닫혀 있어도 그려 두고 숨김 (열 때 0.24초 동안 아래 12px에서 떠오름)
 */
export default function QueryHistory({
  id,
  open,
  entries,
  current,
  onPick,
  onClose,
  className,
}: QueryHistoryProps) {
  const listRef = useRef<HTMLOListElement>(null)
  // 갈래가 있으면 줄 순서가 물은 순서가 아니라서 옅게 하지 않음
  const fades = entries.every(({ branchedFrom }) => !branchedFrom)

  // 열 때 지금 보는 결과(없으면 마지막 질문)가 보이게 목록만 옮김 (scrollIntoView는 그래프 패널까지 밀어 올림)
  useLayoutEffect(() => {
    const list = listRef.current
    if (!open || !list) return
    const row = list.querySelector('[aria-current]') ?? list.lastElementChild
    if (!row) return
    const box = list.getBoundingClientRect()
    const target = row.getBoundingClientRect()
    if (target.top < box.top) list.scrollTop += target.top - box.top
    else if (target.bottom > box.bottom) list.scrollTop += target.bottom - box.bottom
  }, [open])

  return (
    <div
      id={id}
      role="region"
      aria-label="질문 기록"
      // 닫히는 0.24초 동안 아직 보이는 줄을 눌러도 그래프가 안 바뀌게 바로 막음
      inert={!open}
      // 상자를 눌러도 입력창 포커스를 뺏지 않음 (그대로 이어서 입력 · Esc로 닫기)
      onMouseDown={(event) => event.preventDefault()}
      className={cn(
        'flex flex-col gap-3.5 rounded-lg border border-ai bg-surface/80 px-5 py-4 shadow-hologram backdrop-blur-hologram transition-[opacity,translate,visibility] duration-240 ease-out motion-reduce:transition-none',
        open ? 'visible translate-y-0 opacity-100' : 'invisible translate-y-3 opacity-0',
        className,
      )}
    >
      <div className="flex shrink-0 items-center gap-1.5">
        <Icon name="sparkle" size={16} className="text-icon-brand" />
        <p className="text-small-strong text-brand">질문 기록</p>
        <p className="min-w-0 flex-1 text-small text-placeholder">
          · 이 결과에서 {entries.length}개
        </p>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xs text-caption text-placeholder hover:text-secondary focus-visible:outline-2 focus-visible:outline-focus"
        >
          Esc 닫기
        </button>
      </div>
      <hr className="shrink-0 border-ai" />
      <ol
        ref={listRef}
        className="-mx-1 flex max-h-72 min-h-0 flex-col gap-2.5 overflow-y-auto px-1"
      >
        {entries.map((entry, index) => {
          const isCurrent = index === current
          return (
            <li
              key={`${index}:${entry.at?.getTime() ?? ''}:${entry.question}`}
              aria-current={isCurrent || undefined}
              style={{ paddingLeft: `${Math.min(entry.depth ?? 0, DEPTH_MAX) * 1.25}rem` }}
            >
              <button
                type="button"
                disabled={entry.unavailable}
                onClick={() => onPick(index)}
                className={cn(
                  'flex w-full flex-col gap-0.75 rounded-md px-2 py-1.5 text-left transition-[opacity,background-color] focus-visible:outline-2 focus-visible:outline-focus',
                  isCurrent
                    ? 'bg-chip-selected'
                    : entry.unavailable
                      ? 'cursor-default opacity-65'
                      : cn(
                          'hover:bg-subtle hover:opacity-100',
                          fades && FADE[Math.min(entries.length - 1 - index, 3)],
                        ),
                )}
              >
                {entry.branchedFrom && (
                  <span className="w-full truncate pl-4 text-caption text-placeholder">
                    ‘{entry.branchedFrom}’에서 갈라짐
                  </span>
                )}
                <span className="flex w-full items-center gap-2">
                  <span aria-hidden className="text-body-strong text-brand">
                    ›
                  </span>
                  <span className="min-w-0 flex-1 truncate text-body-strong text-primary">
                    {entry.question}
                  </span>
                  {isCurrent && (
                    <span className="shrink-0 text-caption-strong text-brand">지금 보는 결과</span>
                  )}
                  {entry.at && (
                    <time
                      dateTime={entry.at.toISOString()}
                      className="shrink-0 text-caption text-placeholder"
                    >
                      {formatTime(entry.at)}
                    </time>
                  )}
                </span>
                <span className="flex items-center gap-1.5 pl-4">
                  <span
                    aria-hidden
                    className={cn(
                      'size-1.5 shrink-0 rounded-full bg-current',
                      entry.empty ? 'text-placeholder' : 'text-graph-person',
                    )}
                  />
                  <span className="min-w-0 truncate text-small text-secondary">
                    {entry.summary}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      <p className="shrink-0 text-caption text-placeholder">
        기록을 누르면 그래프가 그때 결과로 돌아가요
      </p>
    </div>
  )
}
