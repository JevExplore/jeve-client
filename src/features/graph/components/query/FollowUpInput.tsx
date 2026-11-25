import { useState, type FormEvent } from 'react'

import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'
import { QUESTION_MAX, questionTextSchema, SendButton } from '@/features/search'

interface FollowUpInputProps {
  /** 보냈으면 true (입력창을 비움) */
  onAsk: (question: string) => boolean
  className?: string
}

/** Figma Follow-up Input (82:350) — 그래프 위에 떠 있는 한 줄 후속 질문 */
export default function FollowUpInput({ onAsk, className }: FollowUpInputProps) {
  const [value, setValue] = useState('')

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (onAsk(value)) setValue('')
  }

  return (
    <form
      onSubmit={onSubmit}
      className={cn(
        'flex h-13 items-center gap-2.5 rounded-full border border-subtle bg-surface pr-2 pl-4.5 shadow-floating transition-colors focus-within:border-strong',
        className,
      )}
    >
      <Icon name="search" className="text-icon-default" />
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        maxLength={QUESTION_MAX}
        aria-label="이 결과에서 더 찾기"
        placeholder="이 결과에서 더 찾기 · 예: 이 중 React를 써 본 사람은?"
        className="min-w-0 flex-1 bg-transparent text-body-large text-primary outline-none placeholder:text-placeholder"
      />
      <SendButton enabled={questionTextSchema.safeParse(value).success} />
    </form>
  )
}
