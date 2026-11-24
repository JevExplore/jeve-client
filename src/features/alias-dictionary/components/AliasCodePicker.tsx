import { useState } from 'react'

import { Icon, TextField } from '@/common/components'

import { aliasKey } from '../hooks/useAliasDictionary'
import { DICTIONARY_TYPE_LABEL, type DictionaryEntry, type DictionaryType } from '../types'

interface AliasCodePickerProps {
  type: DictionaryType
  entries: DictionaryEntry[]
  onPick: (code: string) => void
  onClose: () => void
}

/** 보여줄 후보 수 */
const MAX_RESULTS = 8

/**
 * '별칭 추가' — 별칭을 넣을 표준 코드를 먼저 고름 (Figma에 없는 단계라 편집 패널 모양을 따름)
 * 고르면 그 코드의 별칭 편집으로 넘어감
 */
export default function AliasCodePicker({ type, entries, onPick, onClose }: AliasCodePickerProps) {
  const [query, setQuery] = useState('')
  const q = aliasKey(query)
  const results = (
    q
      ? entries.filter((e) =>
          aliasKey([e.code, e.name, e.category, ...e.aliases].join(' ')).includes(q),
        )
      : entries
  ).slice(0, MAX_RESULTS)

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
        <ul className="flex flex-col gap-1.5">
          {results.map((entry) => (
            <li key={entry.code}>
              <button
                type="button"
                onClick={() => onPick(entry.code)}
                className="flex w-full items-center gap-2.5 rounded-control border border-subtle px-3 py-2.5 text-left transition-colors hover:border-strong hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
              >
                <span className="w-12 shrink-0 text-small-strong text-secondary">{entry.code}</span>
                <span className="min-w-0 flex-1 truncate text-body-strong text-primary">
                  {entry.name}
                </span>
                <span className="max-w-24 shrink-0 truncate text-small text-placeholder">
                  {entry.category}
                </span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="py-8 text-center text-body text-placeholder">맞는 코드가 없어요.</li>
          )}
        </ul>
      </div>
    </div>
  )
}
