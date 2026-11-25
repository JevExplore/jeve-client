import { cn } from '@/common/utils/cn'

import ToggleChip from '../shared/ToggleChip'

interface QuerySuggestionsProps {
  questions: string[]
  /** 지금 강조 중인 질문 (같은 칩을 켜 둠) */
  activeQuestion: string | null
  onAsk: (question: string) => void
  className?: string
}

/** 후속 질문 입력 위의 질문 칩 — 누르면 결과 그래프에서 그 답만 강조 */
export default function QuerySuggestions({
  questions,
  activeQuestion,
  onAsk,
  className,
}: QuerySuggestionsProps) {
  return (
    <div role="group" aria-label="이어서 물어보기" className={cn('flex gap-1.5', className)}>
      {questions.map((question) => (
        <ToggleChip
          key={question}
          size="small"
          selected={question === activeQuestion}
          onClick={() => onAsk(question)}
          className="max-w-56"
        >
          {question}
        </ToggleChip>
      ))}
    </div>
  )
}
