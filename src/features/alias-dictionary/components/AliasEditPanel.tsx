import { useState, type KeyboardEvent } from 'react'

import { AliasChip, Badge, Button, Icon, TextField } from '@/common/components'
import { topicParticle } from '@/common/utils/korean'

import { aliasKey, uniqueAliases } from '../hooks/useAliasDictionary'
import {
  DICTIONARY_TYPE_LABEL,
  type DictionaryEntry,
  type DictionaryType,
  type PendingAlias,
} from '../types'

/** 서버 DictionaryAliasRequest @Size(max = 200) 기준 */
const ALIAS_MAX = 200

interface DraftAlias {
  text: string
  /** 검토에서 들어온 별칭이면 검토 항목 코드 */
  fromReview?: string
}

interface AliasEditPanelProps {
  entry: DictionaryEntry
  pending: PendingAlias[]
  findOwner: (type: DictionaryType, alias: string, exceptCode: string) => DictionaryEntry | null
  onSave: (aliases: string[]) => void
  onClose: () => void
  saving?: boolean
  saveError?: string | null
}

/** Figma 별칭 사전 Side Panel (116:1914) — 코드 · 이름은 잠금, 별칭만 넣고 빼기 */
export default function AliasEditPanel({
  entry,
  pending,
  findOwner,
  onSave,
  onClose,
  saving = false,
  saveError = null,
}: AliasEditPanelProps) {
  // 조회 키가 같은 별칭은 하나만 (같은 칩이 두 개 나오거나 한 번에 같이 지워지지 않게)
  const [draft, setDraft] = useState<DraftAlias[]>(() =>
    uniqueAliases(
      [
        ...entry.aliases.map((text) => ({ text })),
        ...pending.map((p) => ({ text: p.text, fromReview: p.fromReview })),
      ],
      (alias) => alias.text,
    ),
  )
  const [input, setInput] = useState('')
  const [error, setError] = useState<string>()

  // entry.aliases 기준으로 파생 계산해 부분 저장 동기화·삭제 후 재입력 시에도 상태가 어긋나지 않게 함
  const savedKeys = new Set(entry.aliases.map(aliasKey))
  const draftKeys = new Set(draft.map((d) => aliasKey(d.text)))
  const addedCount = draft.filter((d) => !savedKeys.has(aliasKey(d.text))).length
  const removedCount = entry.aliases.filter((a) => !draftKeys.has(aliasKey(a))).length
  const changeCount = addedCount + removedCount
  const fromReview = draft.filter((d) => d.fromReview)

  const addAlias = () => {
    const text = input.trim().replace(/\s+/g, ' ')
    if (!text) return draft
    if (text.length > ALIAS_MAX) {
      setError(`별칭은 ${ALIAS_MAX}자까지 입력할 수 있어요.`)
      return
    }
    if (draft.some((d) => aliasKey(d.text) === aliasKey(text))) {
      setError('이미 들어 있는 별칭이에요.')
      return
    }
    const owner = findOwner(entry.type, text, entry.code)
    if (owner) {
      setError(`'${text}'${topicParticle(text)} 이미 ${owner.code} ${owner.name}의 별칭이에요.`)
      return
    }
    const next = [...draft, { text }]
    setDraft(next)
    setError(undefined)
    setInput('')
    return next
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
    event.preventDefault()
    addAlias()
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-col gap-1 px-6 pt-6 pb-4">
        <div className="flex items-center gap-2">
          <h2 className="max-w-58 truncate text-title-panel text-primary">
            {entry.code} {entry.name}
          </h2>
          <Badge tone="danger">{DICTIONARY_TYPE_LABEL[entry.type]}</Badge>
          <button
            type="button"
            aria-label="닫기"
            disabled={saving}
            onClick={onClose}
            className="ml-auto flex rounded-xs text-icon-default transition-colors hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-40"
          >
            <Icon name="x" />
          </button>
        </div>
        <p className="truncate text-body text-secondary">
          별칭 편집{changeCount > 0 && ` · 변경 ${changeCount}건 (저장 전)`}
        </p>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto px-6 pb-6">
        <section className="flex flex-col gap-2">
          <h3 className="text-label-nav text-primary">표준 코드 · 이름</h3>
          <p className="flex h-11 items-center gap-2.5 rounded-md border border-subtle bg-page px-3.5">
            <Icon name="lock" size={16} className="text-icon-default" />
            <span className="truncate text-label-nav text-secondary">
              {entry.code} {entry.name}
            </span>
          </p>
          <p className="text-caption text-placeholder">코드와 이름은 마스터 데이터에서 관리해요.</p>
        </section>

        <section className="flex flex-col gap-2.5">
          <h3 className="text-label-nav text-primary">별칭</h3>
          <div className="flex flex-wrap gap-1.5">
            {/* 넣을 때 aliasKey로 중복을 막아서 key와 지우기 기준으로 씀 */}
            {draft.map((alias) => {
              const key = aliasKey(alias.text)
              return (
                <AliasChip
                  key={key}
                  isNew={!savedKeys.has(key)}
                  onRemove={
                    saving
                      ? undefined
                      : () => setDraft((prev) => prev.filter((d) => aliasKey(d.text) !== key))
                  }
                >
                  {alias.text}
                </AliasChip>
              )
            })}
            {draft.length === 0 && (
              <span className="text-small text-placeholder">별칭이 없어요.</span>
            )}
          </div>
          {fromReview.map((alias) => (
            <p key={aliasKey(alias.text)} className="text-caption text-brand">
              &apos;{alias.text}&apos;{topicParticle(alias.text)} 검토({alias.fromReview})에서
              추가됐어요.
            </p>
          ))}

          <TextField
            label="새 별칭"
            placeholder="새 별칭 입력"
            trailing={
              <Button
                variant="secondary"
                size="small"
                disabled={saving || !input.trim()}
                onClick={addAlias}
              >
                추가
              </Button>
            }
            maxLength={ALIAS_MAX}
            disabled={saving}
            value={input}
            onChange={(event) => {
              setInput(event.target.value)
              setError(undefined)
            }}
            onKeyDown={onKeyDown}
            errorText={error}
          />
        </section>

        <p className="flex gap-2 rounded-control bg-page px-3 py-2.5 text-small text-secondary">
          <Icon name="alert-circle" size={16} className="mt-0.5 shrink-0 text-icon-default" />
          표현 전체만 보고 이 코드로 확정할 수 있는 표기만 넣어요. &apos;SK&apos;,
          &apos;Unix&apos;처럼 뜻이 넓은 말은 넣지 않아요.
        </p>
      </div>

      <footer className="flex flex-col items-center gap-2.5 border-t border-subtle px-6 pt-4 pb-5">
        {saveError ? (
          <p role="alert" className="w-full text-center text-small text-error">
            {saveError}
          </p>
        ) : (
          <p className="text-small text-placeholder">
            저장하면 별칭 사전에 반영되고 이후 정규화부터 적용돼요
          </p>
        )}
        <div className="flex w-full gap-2.5">
          <Button variant="secondary" className="flex-1" disabled={saving} onClick={onClose}>
            취소
          </Button>
          <Button
            className="h-12 flex-1"
            disabled={saving || (changeCount === 0 && !input.trim())}
            onClick={() => {
              const aliases = addAlias()
              if (aliases) onSave(aliases.map((alias) => alias.text))
            }}
          >
            {saving ? '저장 중…' : '저장'}
          </Button>
        </div>
      </footer>
    </div>
  )
}
