import { useId, useRef, useState, type KeyboardEvent } from 'react'

import { cn } from '@/common/utils/cn'

import { questionTitleSchema, TITLE_MAX } from '../types'

interface RenameFieldProps {
  initialTitle: string
  /** byKey: Enter로 끝냈는지 (키보드로 끝냈으면 포커스를 그 줄로 돌려줌) */
  onSave: (title: string, byKey: boolean) => void
  onCancel: (byKey: boolean) => void
}

/** Figma User1 / Home – 이름 변경 (227:3383) — 줄 자리에서 바로 고침. Enter 저장 · Esc 취소 */
export default function RenameField({ initialTitle, onSave, onCancel }: RenameFieldProps) {
  const [value, setValue] = useState(initialTitle)
  const [error, setError] = useState<string>()
  const hintId = useId()
  // Enter · Esc로 끝내면 입력칸이 사라지며 blur가 한 번 더 올 수 있음 → 이미 끝났으면 무시
  const finishedRef = useRef(false)

  const save = (byKey: boolean) => {
    const parsed = questionTitleSchema.safeParse(value)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message)
      return false
    }
    finishedRef.current = true
    onSave(parsed.data, byKey)
    return true
  }

  const cancel = (byKey: boolean) => {
    finishedRef.current = true
    onCancel(byKey)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') {
      event.preventDefault()
      save(true)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      cancel(true)
    }
  }

  return (
    <div className="flex flex-col gap-1 py-0.5">
      <input
        // 이름 변경을 고르면 바로 고칠 수 있게
        autoFocus
        onFocus={(event) => event.currentTarget.select()}
        aria-label="질문 이름"
        aria-describedby={hintId}
        aria-invalid={error ? true : undefined}
        maxLength={TITLE_MAX}
        value={value}
        onChange={(event) => {
          setValue(event.target.value)
          setError(undefined)
        }}
        onKeyDown={onKeyDown}
        // 다른 곳을 누르면 저장, 저장할 수 없는 값이면 원래 이름으로 되돌림
        onBlur={() => {
          if (finishedRef.current) return
          if (!save(false)) cancel(false)
        }}
        className={cn(
          'h-8.5 w-full rounded-md border-thick bg-surface px-3 text-body text-primary outline-none',
          error ? 'border-error' : 'border-focus',
        )}
      />
      <p
        id={hintId}
        className={cn('text-right text-caption', error ? 'text-error' : 'text-placeholder')}
      >
        {error ?? 'Enter 저장 · Esc 취소'}
      </p>
    </div>
  )
}
