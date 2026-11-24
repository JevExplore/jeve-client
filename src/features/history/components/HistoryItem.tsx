import { useState } from 'react'
import { Link } from 'react-router'

import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'
import { searchResultPath } from '@/router/paths'

import type { QuestionRecord } from '../types'
import HistoryItemMore from './HistoryItemMore'
import RenameField from './RenameField'

interface HistoryItemProps {
  record: QuestionRecord
  /** 지금 보고 있는 질문 */
  active: boolean
  onTogglePin: () => void
  onRename: (title: string) => void
  onDelete: () => void
}

/**
 * Figma Sidebar History Item (226:56) — 34px 한 줄. 이름 변경 중이면 그 자리에 입력칸
 * '⋯' 자리(16px)는 평소에도 비워 둬서 마우스를 올려도 글자가 잘리는 위치가 바뀌지 않음
 */
export default function HistoryItem({
  record,
  active,
  onTogglePin,
  onRename,
  onDelete,
}: HistoryItemProps) {
  const [renaming, setRenaming] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  // 이름 변경을 키보드로 끝내면 다시 그 줄의 '⋯'에 포커스 (안 그러면 포커스가 화면 맨 위로 사라짐)
  const [returnFocus, setReturnFocus] = useState(false)

  const endRename = (byKey: boolean) => {
    setReturnFocus(byKey)
    setRenaming(false)
  }

  if (renaming) {
    return (
      <li>
        <RenameField
          initialTitle={record.title}
          onSave={(title, byKey) => {
            onRename(title)
            endRename(byKey)
          }}
          onCancel={endRename}
        />
      </li>
    )
  }

  return (
    <li
      data-question-id={record.id}
      className={cn(
        'group relative flex h-8.5 items-center gap-2 rounded-md px-3 transition-colors focus-within:bg-subtle',
        active || menuOpen ? 'bg-subtle' : 'hover:bg-subtle',
      )}
    >
      {/* 줄 전체를 누르면 열리게 링크를 줄 크기로 펼치고, '⋯' 버튼만 그 위에 올림 */}
      <Link
        to={searchResultPath(record.id)}
        aria-current={active ? 'page' : undefined}
        className="flex min-w-0 flex-1 items-center gap-2 outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:outline-2 focus-visible:after:outline-focus"
      >
        {record.pinned && <Icon name="pin" size={14} className="text-icon-default" />}
        <span className={cn('truncate text-body', active ? 'text-primary' : 'text-secondary')}>
          {record.title}
        </span>
      </Link>
      <HistoryItemMore
        title={record.title}
        pinned={record.pinned}
        open={menuOpen}
        onOpenChange={setMenuOpen}
        focusOnMount={returnFocus}
        onTogglePin={onTogglePin}
        onRename={() => {
          setReturnFocus(false)
          setRenaming(true)
        }}
        onDelete={onDelete}
      />
    </li>
  )
}
