import { useMemo, useState } from 'react'

import {
  MASTER_CODE_DIGITS,
  MASTER_CODE_PREFIX,
  MASTER_TYPES,
  type MasterEntry,
  type MasterType,
  type NewMasterEntry,
} from '../types'

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase()

/**
 * 다음 코드 — 같은 종류 코드 중 가장 큰 번호 + 1 (S0150 → S0151).
 * 목록이 비어 있으면 1번부터, 형식이 다른 코드는 번호 계산에서 뺌
 */
export function nextCode(type: MasterType, entries: MasterEntry[]) {
  const prefix = MASTER_CODE_PREFIX[type]
  const last = entries.reduce((max, e) => {
    if (!e.code.startsWith(prefix)) return max
    const number = Number(e.code.slice(prefix.length))
    return Number.isInteger(number) ? Math.max(max, number) : max
  }, 0)
  return `${prefix}${String(last + 1).padStart(MASTER_CODE_DIGITS, '0')}`
}

/** 마스터 데이터 — 종류 탭 · 검색 · 새 항목 추가 (고치기 · 지우기 없음) */
export function useMasterData(initialEntries: MasterEntry[]) {
  const [entries, setEntries] = useState(initialEntries)
  const [tab, setTab] = useState<MasterType>('tech')
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  /** 방금 추가한 항목 (표에서 표시) */
  const [addedCode, setAddedCode] = useState<string | null>(null)

  const counts = useMemo(
    () =>
      Object.fromEntries(
        MASTER_TYPES.map((type) => [type, entries.filter((e) => e.type === type).length]),
      ) as Record<MasterType, number>,
    [entries],
  )

  const tabEntries = useMemo(() => entries.filter((e) => e.type === tab), [entries, tab])
  const filtered = useMemo(() => {
    const q = normalize(query)
    if (!q) return tabEntries
    return tabEntries.filter((e) => normalize(`${e.code} ${e.name} ${e.category}`).includes(q))
  }, [tabEntries, query])

  /** 이 종류에서 고를 수 있는 분류 (이미 쓰는 분류) */
  const categories = useMemo(
    () => [...new Set(tabEntries.map((e) => e.category).filter(Boolean))].sort(),
    [tabEntries],
  )

  /** 같은 종류에 같은 이름이 이미 있는지 */
  const findSameName = (name: string) =>
    tabEntries.find((e) => normalize(e.name) === normalize(name)) ?? null

  const add = ({ name, category, firstAlias }: NewMasterEntry) => {
    const code = nextCode(tab, tabEntries)
    const entry: MasterEntry = {
      type: tab,
      code,
      name: name.trim(),
      category,
      ...(firstAlias ? { aliasCount: 1 } : {}),
    }
    setEntries((prev) => [...prev, entry])
    setAdding(false)
    setQuery('')
    setAddedCode(code)
  }

  return {
    counts,
    tab,
    setTab: (type: MasterType) => {
      setTab(type)
      setAddedCode(null)
    },
    query,
    setQuery,
    entries: filtered,
    tabEntries,
    categories,
    adding,
    openAdd: () => setAdding(true),
    closeAdd: () => setAdding(false),
    addedCode,
    findSameName,
    add,
  }
}
