import type { ReactNode } from 'react'

import { AliasChip, Icon, Pagination, Tabs, type TabOption } from '@/common/components'
import { cn } from '@/common/utils/cn'

import {
  DICTIONARY_TYPE_LABEL,
  type DictionaryEntry,
  type DictionaryType,
  type PendingAlias,
} from '../types'

interface DictionaryTableProps {
  tab: DictionaryType
  onTabChange: (tab: DictionaryType) => void
  counts: Record<DictionaryType, number> | null
  entries: DictionaryEntry[]
  selectedCode: string | null
  pendingFor: (code: string) => PendingAlias[]
  onEdit: (code: string) => void
  total?: number
  pageStart?: number
  page?: number
  totalPages?: number
  onPageChange?: (page: number) => void
  loading?: boolean
  stale?: boolean
  /** 목록을 못 받음 (처음 불러오기 실패 · 권한 없음). 표 틀은 그대로 두고 행 자리에 이 문구를 보임 */
  failure?: ReactNode
  /** 이미 받은 목록은 보이는데 다시 받기가 실패함 — 열 이름 위에 (ReloadFailedAlert) */
  notice?: ReactNode
}

const TYPES: DictionaryType[] = ['client', 'tech', 'role']

/** 별칭 사전 표 — 종류 탭 · 코드 · 이름 · 분류 · 별칭 · 편집 · 페이지 */
export default function DictionaryTable({
  tab,
  onTabChange,
  counts,
  entries,
  selectedCode,
  pendingFor,
  onEdit,
  total,
  pageStart = 0,
  page = 1,
  totalPages = 1,
  onPageChange,
  loading = false,
  stale = false,
  failure,
  notice,
}: DictionaryTableProps) {
  const tabs: TabOption<DictionaryType>[] = TYPES.map((type) => ({
    value: type,
    label: DICTIONARY_TYPE_LABEL[type],
    count: counts?.[type],
  }))

  const resolvedTotal = total ?? entries.length
  const range =
    resolvedTotal === 0
      ? '0건'
      : `${resolvedTotal}건 중 ${pageStart + 1}–${pageStart + entries.length}`

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-subtle bg-surface">
      <Tabs
        aria-label="사전 종류"
        options={tabs}
        value={tab}
        onChange={onTabChange}
        className="border-b border-subtle px-5 pt-3.5"
      />

      {notice && <div className="px-5 pt-3">{notice}</div>}
      <div
        aria-hidden
        className="flex gap-4 bg-page px-5 pt-2.5 pb-2 text-small-medium text-placeholder"
      >
        <span className="w-16 shrink-0">코드</span>
        <span className="w-42 shrink-0">이름</span>
        <span className="w-30 shrink-0">분류</span>
        <span className="min-w-0 flex-1">별칭</span>
        <span className="w-7 shrink-0" />
      </div>

      <ul
        className={cn(
          'min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto transition-opacity',
          stale && 'opacity-60',
        )}
      >
        {entries.map((entry) => {
          const selected = entry.code === selectedCode
          const pending = pendingFor(entry.code)
          return (
            <li
              key={`${entry.type}:${entry.code}`}
              onClick={() => onEdit(entry.code)}
              className={cn(
                'flex cursor-pointer items-center gap-4 border-b border-subtle px-5 py-3 transition-colors',
                selected ? 'bg-subtle' : 'hover:bg-surface-hover',
              )}
            >
              <span className="w-16 shrink-0 truncate text-body-strong text-secondary">
                {entry.code}
              </span>
              <span className="w-42 shrink-0 truncate text-label-strong text-primary">
                {entry.name}
              </span>
              <span className="w-30 shrink-0 truncate text-body text-secondary">
                {entry.category}
              </span>
              <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                {entry.aliases.map((alias) => (
                  <AliasChip key={alias}>{alias}</AliasChip>
                ))}
                {pending.map((p) => (
                  <AliasChip key={`new-${p.text}`} isNew>
                    {p.text}
                  </AliasChip>
                ))}
              </span>
              <button
                type="button"
                aria-label={`${entry.code} ${entry.name} 별칭 편집`}
                onClick={(event) => {
                  event.stopPropagation()
                  onEdit(entry.code)
                }}
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-md text-icon-default transition-colors hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus',
                  selected ? 'bg-surface' : 'hover:bg-subtle',
                )}
              >
                <Icon name="pencil" size={18} />
              </button>
            </li>
          )
        })}
        {failure !== undefined && entries.length === 0 && (
          <li className="flex h-full flex-col items-center justify-center gap-3 py-16 text-body text-placeholder">
            {failure}
          </li>
        )}
        {failure === undefined && !loading && entries.length === 0 && (
          <li className="py-16 text-center text-body text-placeholder">맞는 항목이 없어요.</li>
        )}
        {failure === undefined && loading && entries.length === 0 && (
          <li className="py-16 text-center text-body text-placeholder">불러오는 중…</li>
        )}
      </ul>

      {onPageChange && failure === undefined && (
        <footer className="flex items-center justify-between border-t border-subtle px-5 py-3">
          <span className="text-small text-placeholder">{range}</span>
          <Pagination page={page} totalPages={Math.max(1, totalPages)} onChange={onPageChange} />
        </footer>
      )}
    </section>
  )
}
