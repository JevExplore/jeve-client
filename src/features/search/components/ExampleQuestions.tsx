import { cn } from '@/common/utils/cn'

import { useExampleQuestions } from '../hooks/useExampleQuestions'

interface ExampleQuestionsProps {
  /** 예시 위에 붙는 말 */
  title: string
  onPick: (question: string) => void
  /** 결과에서 이어 물은 질문인지. 예시도 이어 묻는 말로 바꿈 */
  followUp?: boolean
  /** 답을 기다리는 중 */
  disabled?: boolean
  className?: string
}

/** 눌러서 바로 물어볼 수 있는 예시 질문 (검색 홈, 검색하지 못했을 때 안내) */
export default function ExampleQuestions({
  title,
  onPick,
  followUp = false,
  disabled = false,
  className,
}: ExampleQuestionsProps) {
  const questions = useExampleQuestions()
  if (questions.length === 0) return null
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <p className="text-label-nav text-placeholder">{title}</p>
      <div className="flex flex-wrap gap-2">
        {questions
          .map((text) => (followUp ? `그중 ${text}` : text))
          .map((question) => (
            <button
              key={question}
              type="button"
              disabled={disabled}
              onClick={() => onPick(question)}
              className="rounded-full border border-subtle bg-surface px-3 py-1 text-body-medium text-secondary transition-colors focus-visible:outline-2 focus-visible:outline-focus enabled:hover:border-strong enabled:hover:text-primary disabled:opacity-50"
            >
              {question}
            </button>
          ))}
      </div>
    </div>
  )
}
