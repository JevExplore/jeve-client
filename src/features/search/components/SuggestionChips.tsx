import { Icon } from '@/common/components'

interface SuggestionChipsProps {
  questions: string[]
  onAsk: (question: string) => void
}

/** Figma Suggestion Chip (67:149) — 누르면 그 질문으로 바로 검색 */
export default function SuggestionChips({ questions, onAsk }: SuggestionChipsProps) {
  return (
    <ul aria-label="추천 질문" className="flex flex-wrap gap-2">
      {questions.map((question) => (
        <li key={question}>
          <button
            type="button"
            title={question}
            onClick={() => onAsk(question)}
            className="flex items-center gap-1.5 rounded-full border border-subtle bg-surface py-2 pr-3.5 pl-3 text-icon-default transition-colors hover:border-strong hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus"
          >
            <Icon name="search" size={16} />
            <span className="max-w-42.5 truncate text-body-medium text-secondary">{question}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
