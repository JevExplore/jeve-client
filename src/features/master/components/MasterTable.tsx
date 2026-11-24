import { useEffect, useRef } from 'react'

import { Tabs, type TabOption } from '@/common/components'
import { cn } from '@/common/utils/cn'

import { MASTER_TYPE_LABEL, MASTER_TYPES, type MasterEntry, type MasterType } from '../types'

interface MasterTableProps {
  tab: MasterType
  onTabChange: (tab: MasterType) => void
  counts: Record<MasterType, number>
  entries: MasterEntry[]
  /** 방금 추가한 항목 — 보이게 스크롤하고 표시 */
  addedCode: string | null
}

/**
 * 마스터 데이터 표 — 종류 탭 · 코드 · 이름 · 분류 · 별칭 수 (읽기 전용)
 * Figma에 행 시안이 없어 글자 스타일은 별칭 사전 표(116:1616)와 같게 맞춤
 */
export default function MasterTable({
  tab,
  onTabChange,
  counts,
  entries,
  addedCode,
}: MasterTableProps) {
  const addedRef = useRef<HTMLLIElement>(null)

  useEffect(() => {
    addedRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [addedCode])

  const tabs: TabOption<MasterType>[] = MASTER_TYPES.map((type) => ({
    value: type,
    label: MASTER_TYPE_LABEL[type],
    count: counts[type],
  }))

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-subtle bg-surface">
      <Tabs
        aria-label="마스터 종류"
        options={tabs}
        value={tab}
        onChange={onTabChange}
        className="border-b border-subtle px-5 pt-3.5"
      />

      <div
        aria-hidden
        className="flex gap-4 bg-page px-5 pt-2.5 pb-2 text-small-medium text-placeholder"
      >
        <span className="w-16 shrink-0">코드</span>
        <span className="min-w-0 flex-1">이름</span>
        <span className="w-62.5 shrink-0">분류</span>
        <span className="w-16 shrink-0 text-right">별칭</span>
      </div>

      <ul className="min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto">
        {entries.map((entry) => {
          const added = entry.code === addedCode
          return (
            <li
              key={entry.code}
              ref={added ? addedRef : undefined}
              className={cn(
                'flex items-center gap-4 border-b border-subtle px-5 py-3',
                added && 'bg-brand-subtle',
              )}
            >
              <span className="w-16 shrink-0 truncate text-body-strong text-secondary">
                {entry.code}
              </span>
              <span className="min-w-0 flex-1 truncate text-label-strong text-primary">
                {entry.name}
              </span>
              <span className="w-62.5 shrink-0 truncate text-body text-secondary">
                {entry.category || '–'}
              </span>
              {/* 별칭 사전 행(편집 버튼 size-7)과 같은 높이가 되도록 h-7 */}
              <span className="flex h-7 w-16 shrink-0 items-center justify-end text-body text-secondary">
                {entry.aliasCount !== undefined ? `별칭 ${entry.aliasCount}` : '–'}
              </span>
            </li>
          )
        })}
        {entries.length === 0 && (
          <li className="py-16 text-center text-body text-placeholder">맞는 항목이 없어요.</li>
        )}
      </ul>
    </section>
  )
}
