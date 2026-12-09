import { useMemo, useRef, useState } from 'react'
import { useMatch, useNavigate } from 'react-router'

import { PATHS } from '@/router/paths'

import { byRecent, useHistoryStore } from '../stores/history-store'
import type { QuestionRecord } from '../types'
import DeleteQuestionDialog from './DeleteQuestionDialog'
import HistorySection from './HistorySection'
import NewQuestionLink from './NewQuestionLink'

/** Figma User1 / Home 사이드바 (67:77) — 새 질문 · 고정됨 · 최근 질문 */
export default function HistorySidebar() {
  const records = useHistoryStore((state) => state.records)
  const remove = useHistoryStore((state) => state.remove)
  const togglePin = useHistoryStore((state) => state.togglePin)
  const navRef = useRef<HTMLElement>(null)
  const newQuestionRef = useRef<HTMLAnchorElement>(null)
  const navigate = useNavigate()
  const activeId = useMatch(PATHS.SEARCH_RESULT)?.params.questionId
  const [deleting, setDeleting] = useState<QuestionRecord | null>(null)

  const { pinned, recent } = useMemo(() => {
    const sorted = [...records].sort(byRecent)
    return { pinned: sorted.filter((r) => r.pinned), recent: sorted.filter((r) => !r.pinned) }
  }, [records])

  // 줄이 새로 그려진 뒤 그 줄의 '⋯'에 포커스 (없는 줄이면 '새 질문'으로)
  const focusRowLater = (id: string | undefined) => {
    requestAnimationFrame(() => {
      const more = id
        ? navRef.current?.querySelector<HTMLElement>(
            `[data-question-id="${id}"] [aria-haspopup="menu"]`,
          )
        : null
      ;(more ?? newQuestionRef.current)?.focus()
    })
  }

  // 고정하면 줄이 다른 묶음으로 옮겨 가며 새로 그려져 포커스가 사라지므로, 옮겨 간 줄로 다시 포커스
  const togglePinKeepingFocus = (record: QuestionRecord) => {
    togglePin(record.id)
    focusRowLater(record.id)
  }

  const confirmDelete = () => {
    if (!deleting) return
    // 지운 줄에 있던 포커스가 사라지지 않게 화면 순서로 다음 줄 (없으면 이전 줄)로 옮김
    const ids = [...pinned, ...recent].map((r) => r.id)
    const index = ids.indexOf(deleting.id)
    const nextId = ids[index + 1] ?? ids[index - 1]
    remove(deleting.id)
    setDeleting(null)
    // 지금 보고 있는 질문을 지우면 홈으로 (홈 입력창이 포커스를 가져감)
    if (deleting.id === activeId) void navigate(PATHS.USER_HOME)
    else focusRowLater(nextId)
  }

  return (
    <>
      <NewQuestionLink ref={newQuestionRef} />
      <nav
        ref={navRef}
        aria-label="질문 기록"
        className="mt-7 -mr-3 flex min-h-0 flex-1 scrollbar-on-hover flex-col gap-4 overflow-y-auto pr-3"
      >
        {pinned.length > 0 && (
          <HistorySection
            title="고정됨"
            records={pinned}
            activeId={activeId}
            onTogglePin={togglePinKeepingFocus}
            onDelete={setDeleting}
          />
        )}
        {recent.length > 0 && (
          <HistorySection
            title="최근 질문"
            records={recent}
            activeId={activeId}
            onTogglePin={togglePinKeepingFocus}
            onDelete={setDeleting}
          />
        )}
      </nav>
      <DeleteQuestionDialog
        record={deleting}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
