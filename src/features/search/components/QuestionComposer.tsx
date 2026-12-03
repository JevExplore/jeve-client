import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'

import { useAutosize } from '@/common/hooks/useAutosize'

import { QUESTION_MAX, questionTextSchema } from '../schemas'
import SendButton from './SendButton'

interface QuestionComposerProps {
  /** 보냈으면 true (입력창을 비움) */
  onAsk: (question: string) => boolean | Promise<boolean>
  pending?: boolean
  onDraftChange?: () => void
}

/** 입력창이 이 높이를 넘으면 안에서 스크롤 (px) */
const MAX_HEIGHT = 200

/**
 * Figma Question Input (66:64) — 여러 줄로 늘어나는 질문 입력 + 보내기
 * Enter 보내기 · Shift+Enter 줄바꿈 (한글 조합 중 Enter는 무시)
 */
export default function QuestionComposer({
  onAsk,
  pending = false,
  onDraftChange,
}: QuestionComposerProps) {
  const [value, setValue] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  useAutosize(textareaRef, value, MAX_HEIGHT)

  const send = () => {
    if (pending) return
    void Promise.resolve(onAsk(value)).then((accepted) => {
      if (accepted) setValue('')
    })
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    send()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    send()
  }

  return (
    <form
      onSubmit={onSubmit}
      // 홈에 오면 바로 포커스되므로 진한 테두리 대신 한 단계만 진하게 (Figma 기본 모습 유지)
      className="flex w-full flex-col gap-5 rounded-composer border border-subtle bg-surface pt-5 pr-3.5 pb-3.5 pl-5 shadow-composer transition-colors focus-within:border-strong"
    >
      <textarea
        ref={textareaRef}
        // 홈에 오면 바로 물어볼 수 있게
        autoFocus
        rows={1}
        maxLength={QUESTION_MAX}
        disabled={pending}
        aria-label="찾고 싶은 인재 질문"
        placeholder="찾고 싶은 인재를 물어보세요. 예: SOFA 사업을 함께 한 사람 중 AWS를 써 본 사람은?"
        value={value}
        onChange={(event) => {
          setValue(event.target.value)
          onDraftChange?.()
        }}
        onKeyDown={onKeyDown}
        className="w-full resize-none bg-transparent pr-1.5 text-body-input text-primary outline-none placeholder:text-placeholder disabled:opacity-60"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-body-medium text-placeholder">
          {pending ? '인재 검색 에이전트가 답변을 찾고 있어요…' : ''}
        </span>
        <SendButton
          enabled={!pending && questionTextSchema.safeParse(value).success}
          pending={pending}
        />
      </div>
    </form>
  )
}
