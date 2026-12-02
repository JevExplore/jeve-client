import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { masterQueries } from '@/api/query-keys'
import { Button, Icon, TextField } from '@/common/components'
import { useDebouncedValue } from '@/common/hooks/useDebouncedValue'
import { useQuerySession } from '@/common/hooks/useQuerySession'

import { DICTIONARY_TYPE_LABEL, type DictionaryEntry, type DictionaryType } from '../types'

interface AliasCodePickerProps {
  type: DictionaryType
  onPick: (candidate: Pick<DictionaryEntry, 'type' | 'code' | 'name' | 'category'>) => void
  onClose: () => void
  disabled?: boolean
  error?: string | null
}

const MAX_RESULTS = 20

/**
 * '별칭 추가' — 별칭을 넣을 표준 코드를 마스터 목록(GET /admin/masters)에서 고름.
 * 아직 별칭이 0건인 마스터 코드에도 새 별칭을 등록할 수 있음
 */
export default function AliasCodePicker({
  type,
  onPick,
  onClose,
  disabled = false,
  error = null,
}: AliasCodePickerProps) {
  const session = useQuerySession()
  const [query, setQuery] = useState('')
  const trimmed = query
    .trim()
    .slice(0, 100)
    .replace(/[\uD800-\uDBFF]$/, '')
    .trimEnd()
  const debouncedQuery = useDebouncedValue(trimmed, 250)

  const masterQuery = useQuery({
    ...masterQueries.list(session, {
      type,
      query: debouncedQuery,
      page: 0,
      size: MAX_RESULTS,
    }),
    placeholderData: keepPreviousData,
  })

  const isDenied = masterQuery.data === null
  const results = masterQuery.data?.entries ?? []

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-col gap-1 px-6 pt-6 pb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-title-panel text-primary">별칭 추가</h2>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="ml-auto flex rounded-xs text-icon-default transition-colors hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus"
          >
            <Icon name="x" />
          </button>
        </div>
        <p className="text-body text-secondary">
          별칭을 넣을 {DICTIONARY_TYPE_LABEL[type]} 표준 코드를 골라 주세요.
        </p>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-6 pb-6">
        <TextField
          label="표준 코드 · 이름"
          leadingIcon="search"
          placeholder="코드나 이름으로 찾기"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {error && (
          <p role="alert" className="text-small text-error">
            {error}
          </p>
        )}
        {isDenied ? (
          <p className="py-8 text-center text-body text-secondary">
            마스터 목록을 볼 권한이 없어요.
          </p>
        ) : masterQuery.isError ? (
          <div className="flex flex-col items-center gap-2.5 py-8 text-center">
            <p className="text-body text-secondary">마스터 목록을 불러오지 못했어요.</p>
            <Button
              size="small"
              variant="secondary"
              disabled={masterQuery.isFetching}
              onClick={() => void masterQuery.refetch({ cancelRefetch: false })}
            >
              다시 불러오기
            </Button>
          </div>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {results.map((entry) => (
              <li key={entry.code}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onPick({
                      type,
                      code: entry.code,
                      name: entry.name,
                      category: entry.category,
                    })
                  }
                  className="flex w-full items-center gap-2.5 rounded-control border border-subtle px-3 py-2.5 text-left transition-colors hover:border-strong hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-50"
                >
                  <span className="w-12 shrink-0 text-small-strong text-secondary">
                    {entry.code}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-body-strong text-primary">
                    {entry.name}
                  </span>
                  <span className="max-w-24 shrink-0 truncate text-small text-placeholder">
                    {entry.category}
                  </span>
                </button>
              </li>
            ))}
            {!masterQuery.isPending && results.length === 0 && (
              <li className="py-8 text-center text-body text-placeholder">맞는 코드가 없어요.</li>
            )}
            {masterQuery.isPending && results.length === 0 && (
              <li className="py-8 text-center text-body text-placeholder">불러오는 중…</li>
            )}
          </ul>
        )}
      </div>
    </div>
  )
}
