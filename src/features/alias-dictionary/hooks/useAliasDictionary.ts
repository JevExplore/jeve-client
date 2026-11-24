import { useMemo, useState } from 'react'

import type { DictionaryEntry, DictionaryType, PendingAlias } from '../types'

/** 오른쪽 패널: 별칭 편집 또는 '별칭 추가'(넣을 코드 고르기) */
export type DictionaryPanel = { mode: 'edit'; code: string } | { mode: 'add' } | null

/** 사전 조회 키 — 앞뒤 공백 제거, 반복 공백 하나로, 대소문자 무시 (사전 README lookup.key) */
export const aliasKey = (text: string) =>
  text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()

/** 조회 키가 같은 별칭은 처음 것 하나만 남김 ('Oracle'과 'oracle'은 같은 별칭) */
export function uniqueAliases<T>(items: T[], textOf: (item: T) => string) {
  const seen = new Set<string>()
  return items.filter((item) => {
    const key = aliasKey(textOf(item))
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function matches(entry: DictionaryEntry, query: string) {
  const q = aliasKey(query)
  if (!q) return true
  return [entry.code, entry.name, ...entry.aliases].some((v) => aliasKey(v).includes(q))
}

/** 별칭 사전 — 종류 탭 · 검색 · 편집 패널 · 저장 */
export function useAliasDictionary(
  initialEntries: DictionaryEntry[],
  initialPending: PendingAlias[],
) {
  const [entries, setEntries] = useState(initialEntries)
  const [pending, setPending] = useState(initialPending)
  const [tab, setTab] = useState<DictionaryType>('tech')
  const [query, setQuery] = useState('')
  const [panel, setPanel] = useState<DictionaryPanel>(null)

  const counts = useMemo(
    () => ({
      client: entries.filter((e) => e.type === 'client').length,
      tech: entries.filter((e) => e.type === 'tech').length,
      role: entries.filter((e) => e.type === 'role').length,
    }),
    [entries],
  )

  const tabEntries = useMemo(() => entries.filter((e) => e.type === tab), [entries, tab])
  const filtered = useMemo(() => tabEntries.filter((e) => matches(e, query)), [tabEntries, query])

  const editing =
    panel?.mode === 'edit' ? (entries.find((e) => e.code === panel.code) ?? null) : null

  /** 검토에서 들어온 별칭 중 아직 사전에 없는 것 (이미 있거나 두 번 들어온 별칭은 하나만) */
  const pendingFor = (code: string) => {
    const owned = new Set(entries.find((e) => e.code === code)?.aliases.map(aliasKey))
    return uniqueAliases(
      pending.filter((p) => p.code === code && !owned.has(aliasKey(p.text))),
      (p) => p.text,
    )
  }

  /** 같은 종류 사전에서 이 별칭을 이미 가진 항목 (자기 자신 제외) */
  const findOwner = (type: DictionaryType, alias: string, exceptCode: string) =>
    entries.find(
      (e) =>
        e.type === type &&
        e.code !== exceptCode &&
        e.aliases.some((a) => aliasKey(a) === aliasKey(alias)),
    ) ?? null

  /** 별칭 목록 저장 — 검토에서 들어온 별칭도 함께 반영 */
  const saveAliases = (code: string, aliases: string[]) => {
    setEntries((prev) => prev.map((e) => (e.code === code ? { ...e, aliases } : e)))
    setPending((prev) => prev.filter((p) => p.code !== code))
    setPanel(null)
  }

  return {
    counts,
    tab,
    setTab,
    query,
    setQuery,
    entries: filtered,
    tabEntries,
    panel,
    openEdit: (code: string) => setPanel({ mode: 'edit', code }),
    openAdd: () => setPanel({ mode: 'add' }),
    closePanel: () => setPanel(null),
    editing,
    pendingFor,
    findOwner,
    saveAliases,
  }
}
