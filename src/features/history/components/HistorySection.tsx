import { useHistoryStore } from '../stores/history-store'
import type { QuestionRecord } from '../types'
import HistoryItem from './HistoryItem'

interface SectionProps {
  title: string
  records: QuestionRecord[]
  activeId: string | undefined
  onTogglePin: (record: QuestionRecord) => void
  onDelete: (record: QuestionRecord) => void
}

/** 사이드바의 한 묶음 (고정됨 · 최근 질문) — 회색 작은 제목 + 질문 줄들 */
export default function HistorySection({
  title,
  records,
  activeId,
  onTogglePin,
  onDelete,
}: SectionProps) {
  const rename = useHistoryStore((state) => state.rename)
  return (
    <section className="flex flex-col">
      <h2 className="pb-1.5 pl-3 text-small-medium text-placeholder">{title}</h2>
      <ul className="flex flex-col">
        {records.map((record) => (
          <HistoryItem
            key={record.id}
            record={record}
            active={record.id === activeId}
            onTogglePin={() => onTogglePin(record)}
            onRename={(name) => rename(record.id, name)}
            onDelete={() => onDelete(record)}
          />
        ))}
      </ul>
    </section>
  )
}
