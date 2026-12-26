import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'

import { Icon } from '@/common/components'
import { isFromTextInput } from '@/common/hooks/useEscapeKey'
import { cn } from '@/common/utils/cn'
import { QUESTION_MAX, questionTextSchema, SendButton } from '@/features/search'

import QueryHistory, { type HistoryEntry } from './QueryHistory'

/** 입력창 위 질문 기록 (처음 검색 + 후속 질문) */
export interface FollowUpHistory {
  entries: HistoryEntry[]
  /** 지금 그래프가 보여 주는 줄 (없으면 null) */
  current: number | null
  /** 그 줄의 결과로 그래프를 되돌림 */
  onPick: (index: number) => void
}

interface FollowUpInputProps {
  /** 보냈으면 true (입력창을 비움) */
  onAsk: (question: string) => boolean
  /** 답을 기다리는 중이면 보내기 버튼에 진행 표시 */
  asking?: boolean
  /** 있으면 입력·보내기를 막고 이 안내를 입력창에 보임 */
  disabledHint?: string
  history: FollowUpHistory
  /** 질문 기록 상자가 열렸는지 (뒤 그래프를 흐리는 건 GraphPanel) */
  historyOpen: boolean
  onHistoryOpenChange: (open: boolean) => void
  className?: string
}

/**
 * Figma Follow-up Input (82:350) — 그래프 위에 떠 있는 한 줄 후속 질문
 * 후속 질문을 한 번이라도 했으면 Follow-up Input · 기록 (498:6748): 돋보기 대신 › 프롬프트, 보내기 앞에 기록 칩.
 * 결과 화면 어디서나 / 키로 입력창에 포커스 (마우스를 화면 아래까지 옮기지 않게).
 * 입력창 포커스 · 칩으로 질문 기록을 열고, Esc · 바깥 누르기 · 기록 고르기 · 보내기로 닫음
 */
export default function FollowUpInput({
  onAsk,
  asking = false,
  disabledHint,
  history,
  historyOpen,
  onHistoryOpenChange,
  className,
}: FollowUpInputProps) {
  const [value, setValue] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  // 닫으면서 입력창으로 포커스를 돌려줄 때는 포커스로 다시 열지 않음
  const refocusingRef = useRef(false)
  const historyId = useId()
  // 처음 검색 한 줄뿐이면 기록이 없는 것과 같음 (원래 입력창)
  const shownHistory = history.entries.length > 1 ? history : null
  const hasHistory = shownHistory !== null
  const open = hasHistory && historyOpen

  /** 기록을 닫고 입력창으로 포커스를 돌려줌 (Esc · 칩 · 기록 고르기 · Esc 닫기 버튼) */
  const closeAndRefocus = () => {
    onHistoryOpenChange(false)
    refocusingRef.current = true
    inputRef.current?.focus()
    refocusingRef.current = false
  }

  // 바깥(흐려진 그래프 · 오른쪽 패널 등)을 누르면 닫음
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) onHistoryOpenChange(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open, onHistoryOpenChange])

  const disabled = Boolean(disabledHint)
  // 글자를 쓰는 중이거나 상세 · 비교 창이 떠 있으면 / 를 받지 않음
  useEffect(() => {
    if (disabled) return
    const onSlash = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
      // 체크박스는 글자를 쓰는 칸이 아님 (비교에 담은 뒤 바로 / 를 누를 수 있게)
      const onCheckbox = event.target instanceof Element && event.target.matches('[type=checkbox]')
      if (event.isComposing || (isFromTextInput(event) && !onCheckbox)) return
      if (document.querySelector('dialog[open]')) return
      event.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', onSlash)
    return () => window.removeEventListener('keydown', onSlash)
  }, [disabled])

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!onAsk(value)) return
    setValue('')
    // 답이 그래프에 바로 보이게 닫음
    onHistoryOpenChange(false)
  }

  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key !== 'Escape' || !open) return
    event.preventDefault()
    closeAndRefocus()
  }

  const openHistory = () => {
    if (hasHistory && !refocusingRef.current) onHistoryOpenChange(true)
  }

  return (
    <div
      ref={rootRef}
      onKeyDown={onKeyDown}
      // 키보드로 기록 · 입력창 밖으로 나가면 닫음 (마우스는 위 pointerdown이 맡음)
      onBlur={(event) => {
        const next = event.relatedTarget
        if (open && next && !rootRef.current?.contains(next)) onHistoryOpenChange(false)
      }}
      className={cn('relative', className)}
    >
      <form
        onSubmit={onSubmit}
        className={cn(
          'flex h-13 items-center gap-2.5 rounded-full border bg-surface pr-2 pl-4.5 shadow-floating transition-colors',
          open ? 'border-brand' : 'border-subtle focus-within:border-strong',
        )}
      >
        {hasHistory ? (
          <span aria-hidden className="text-body-input text-brand">
            ›
          </span>
        ) : (
          <Icon name="search" className="text-icon-default" />
        )}
        <input
          ref={inputRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onFocus={openHistory}
          onClick={openHistory}
          maxLength={QUESTION_MAX}
          disabled={disabled}
          aria-keyshortcuts="/"
          aria-label="이 결과에서 더 찾기"
          placeholder={
            disabledHint ??
            (hasHistory
              ? '이어서 물어보세요'
              : '이 결과에서 더 찾기 · 예: 이 중 React를 써 본 사람은?')
          }
          className="peer min-w-0 flex-1 bg-transparent text-body-large text-primary outline-none placeholder:text-placeholder"
        />
        {!disabled && value === '' && (
          <kbd
            aria-hidden
            title="/ 키로 바로 입력"
            className="flex size-5 shrink-0 items-center justify-center rounded-xs border border-subtle font-sans text-caption text-placeholder peer-focus:hidden"
          >
            /
          </kbd>
        )}
        {shownHistory && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={historyId}
            aria-label={`질문 기록 ${shownHistory.entries.length}개 ${open ? '닫기' : '열기'}`}
            onClick={() => (open ? closeAndRefocus() : onHistoryOpenChange(true))}
            className="flex shrink-0 items-center gap-1 rounded-full bg-subtle py-1.5 pr-2 pl-2.5 text-small-medium text-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            기록 {shownHistory.entries.length}
            {/* 닫힘 ⌃ (위로 열림) / 열림 ⌄ */}
            <Icon name="chevron-down" size={14} className={cn(!open && 'rotate-180')} />
          </button>
        )}
        <SendButton
          enabled={!disabledHint && questionTextSchema.safeParse(value).success}
          pending={asking}
        />
      </form>
      {/* 입력창 뒤에 둬서 Tab이 보내기 다음 기록으로 감 (화면에는 위로 뜸) */}
      {shownHistory && (
        <QueryHistory
          id={historyId}
          open={open}
          entries={shownHistory.entries}
          current={shownHistory.current}
          onPick={(index) => {
            shownHistory.onPick(index)
            closeAndRefocus()
          }}
          onClose={closeAndRefocus}
          // 그래프 패널이 낮아도(400px) 상자 위가 패널 밖으로 잘리지 않게 패널 높이에 맞춤.
          // 입력창 아래 여백(20px) + 입력창(52px) + 사이(12px) + 위 여백(12px) = 6rem. 넘치면 목록 안에서 스크롤
          className="absolute inset-x-0 bottom-full mb-3 max-h-[calc(100cqh-6rem)] @4xl:-inset-x-7.5"
        />
      )}
    </div>
  )
}
