import { useEffect, useRef, useState } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'

import { addDictionaryAlias, deactivateDictionaryAlias, getDictionary } from '@/api/dictionary'
import { getApiErrorCode } from '@/api/response'
import { dashboardQueries, dictionaryQueries, masterQueries } from '@/api/query-keys'
import { useDebouncedValue } from '@/common/hooks/useDebouncedValue'
import { useQuerySession } from '@/common/hooks/useQuerySession'

import type { DictionaryEntry, DictionaryType, PendingAlias } from '../types'
import { aliasKey } from './useAliasDictionary'

export const DICTIONARY_PAGE_SIZE = 50
const QUERY_DEBOUNCE_MS = 300
const QUERY_MAX = 100
const TYPES: DictionaryType[] = ['client', 'tech', 'role']
const EMPTY_PENDING: PendingAlias[] = []

export type DictionaryEditPanelState =
  { mode: 'edit'; entry: DictionaryEntry } | { mode: 'add' } | null

function extractServerError(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const body = error.response?.data as { message?: unknown } | undefined
    if (typeof body?.message === 'string' && body.message.trim()) {
      return body.message.trim()
    }
  }
  return fallback
}

function sanitizeQuery(raw: string): string {
  return raw
    .trim()
    .slice(0, QUERY_MAX)
    .replace(/[\uD800-\uDBFF]$/, '')
    .trimEnd()
}

/**
 * 서버가 "이미 원하는 상태"라고 답한 경우 (다른 관리자가 먼저 같은 별칭을 넣었거나 이미 껐음).
 * 목록 갱신 시점과 상관없이 결과가 같으니 실패로 보지 않고 다음 별칭을 계속 저장함
 */
const ALREADY_ADDED = 'DICTIONARY4092'
const ALREADY_INACTIVE = 'DICTIONARY4042'

async function tolerate(request: Promise<unknown>, alreadyDone: string) {
  try {
    await request
  } catch (error) {
    if (getApiErrorCode(error) !== alreadyDone) throw error
  }
}

function isSameEditPanel(panel: DictionaryEditPanelState, entry: DictionaryEntry): boolean {
  return (
    panel?.mode === 'edit' && panel.entry.type === entry.type && panel.entry.code === entry.code
  )
}

/**
 * 별칭 사전 실서버 연동 — GET /admin/dictionary + POST/PATCH /admin/dictionary/aliases
 * 마스터 검색(GET /admin/masters)으로 별칭 0건 코드에도 새 별칭을 추가할 수 있음
 */
export function useDictionaryData() {
  const session = useQuerySession()
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<DictionaryType>('tech')
  const [query, setQuery] = useState('')
  const normalizedQuery = sanitizeQuery(query)
  const debouncedQuery = useDebouncedValue(normalizedQuery, QUERY_DEBOUNCE_MS)

  const [picked, setPicked] = useState({ tab, query: debouncedQuery, page: 0 })
  const filtersChanged = picked.tab !== tab || picked.query !== debouncedQuery
  if (filtersChanged) setPicked({ tab, query: debouncedQuery, page: 0 })
  const page = filtersChanged ? 0 : picked.page

  const [panel, setPanel] = useState<DictionaryEditPanelState>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [pickingCode, setPickingCode] = useState(false)
  const [pickError, setPickError] = useState<string | null>(null)
  const pickRequestRef = useRef(0)
  const savingRef = useRef(false)
  const panelRef = useRef<DictionaryEditPanelState>(panel)
  useEffect(() => {
    panelRef.current = panel
  }, [panel])

  const listQuery = useQuery({
    ...dictionaryQueries.list(session, {
      type: tab,
      query: debouncedQuery,
      page,
      size: DICTIONARY_PAGE_SIZE,
    }),
    placeholderData: keepPreviousData,
  })

  const data = listQuery.data
  const counts = data
    ? (Object.fromEntries(TYPES.map((type) => [type, data.counts[type] ?? 0])) as Record<
        DictionaryType,
        number
      >)
    : null
  const total = data?.total ?? 0
  const shownPage = data?.page ?? page
  const shownSize = data?.size ?? DICTIONARY_PAGE_SIZE
  const totalPages = Math.ceil(total / shownSize)

  const lastPage = Math.max(0, totalPages - 1)
  if (data && !listQuery.isPlaceholderData && page > lastPage) {
    setPicked({ tab, query: debouncedQuery, page: lastPage })
  }

  const entries = data?.entries ?? []

  // 편집 시작 시점의 별칭과 비교해야 다른 관리자가 그사이 추가한 별칭을 끄지 않는다.
  const editing = panel?.mode === 'edit' ? panel.entry : null

  const openEdit = (entry: DictionaryEntry) => {
    if (savingRef.current || isSameEditPanel(panel, entry)) return
    pickRequestRef.current += 1
    setPickingCode(false)
    setSaveError(null)
    setPickError(null)
    setPanel({ mode: 'edit', entry })
  }

  const openEditByCode = (code: string) => {
    if (savingRef.current) return
    const found = entries.find((e) => e.code === code)
    if (found) openEdit(found)
  }

  const pickMasterForEdit = async (
    candidate: Pick<DictionaryEntry, 'type' | 'code' | 'name' | 'category'>,
  ) => {
    if (savingRef.current) return
    const reqId = ++pickRequestRef.current
    setSaveError(null)
    setPickError(null)
    const inPage = entries.find((e) => e.type === candidate.type && e.code === candidate.code)
    if (inPage) {
      setPanel({ mode: 'edit', entry: inPage })
      return
    }
    setPickingCode(true)
    try {
      const res = await getDictionary({
        type: candidate.type,
        query: candidate.code,
        page: 0,
        size: 20,
      })
      if (pickRequestRef.current !== reqId) return
      const exact = res.entries.find((e) => e.type === candidate.type && e.code === candidate.code)
      setPanel({
        mode: 'edit',
        entry: exact ?? { ...candidate, aliases: [] },
      })
    } catch (error) {
      if (pickRequestRef.current !== reqId) return
      setPickError(
        extractServerError(error, '기존 별칭 목록을 불러오지 못했어요. 다시 시도해 주세요.'),
      )
    } finally {
      if (pickRequestRef.current === reqId) {
        setPickingCode(false)
      }
    }
  }

  const findOwner = (type: DictionaryType, alias: string, exceptCode: string) => {
    const key = aliasKey(alias)
    return (
      entries.find(
        (e) =>
          e.type === type && e.code !== exceptCode && e.aliases.some((a) => aliasKey(a) === key),
      ) ?? null
    )
  }

  const saveAliases = async (entry: DictionaryEntry, nextAliases: string[]) => {
    if (savingRef.current) return
    const prevKeys = new Set(entry.aliases.map(aliasKey))
    const nextKeys = new Set(nextAliases.map(aliasKey))
    const toAdd = nextAliases.filter((a) => !prevKeys.has(aliasKey(a)))
    const toDeactivate = entry.aliases.filter((a) => !nextKeys.has(aliasKey(a)))
    const totalOps = toAdd.length + toDeactivate.length

    if (totalOps === 0) {
      setPanel((prev) => (isSameEditPanel(prev, entry) ? null : prev))
      return
    }

    savingRef.current = true
    setSaving(true)
    setSaveError(null)
    let succeeded = 0
    let syncedAliases = [...entry.aliases]
    let failedAlias: { action: 'add' | 'deactivate'; alias: string } | null = null
    try {
      // 추가를 먼저 실행해 409 충돌 시 기존 별칭이 꺼진 채 남지 않도록 함
      for (const alias of toAdd) {
        failedAlias = { action: 'add', alias }
        await tolerate(
          addDictionaryAlias({ type: entry.type, code: entry.code, alias }),
          ALREADY_ADDED,
        )
        succeeded += 1
        syncedAliases = [...syncedAliases, alias]
      }
      for (const alias of toDeactivate) {
        failedAlias = { action: 'deactivate', alias }
        await tolerate(
          deactivateDictionaryAlias({ type: entry.type, code: entry.code, alias }),
          ALREADY_INACTIVE,
        )
        succeeded += 1
        const removedKey = aliasKey(alias)
        syncedAliases = syncedAliases.filter((a) => aliasKey(a) !== removedKey)
      }
      failedAlias = null
      setPanel((prev) => (isSameEditPanel(prev, entry) ? null : prev))
    } catch (error) {
      if (succeeded > 0) {
        // 현재 목록 페이지에 없는 코드도 이미 반영된 별칭을 panel.entry에 동기화해 재저장 시 중복 요청 방지
        setPanel((prev) =>
          isSameEditPanel(prev, entry)
            ? { mode: 'edit', entry: { ...entry, aliases: syncedAliases } }
            : prev,
        )
      }
      if (isSameEditPanel(panelRef.current, entry)) {
        const message = extractServerError(error, '별칭을 저장하지 못했어요. 다시 시도해 주세요.')
        const base =
          failedAlias?.action === 'add' && getApiErrorCode(error) === 'DICTIONARY4091'
            ? `'${failedAlias.alias}' 등록 실패. ${message} 이 별칭을 수정하려면 칩을 지운 뒤 다시 입력해 주세요.`
            : failedAlias
              ? `'${failedAlias.alias}' ${failedAlias.action === 'add' ? '등록' : '삭제'} 실패. ${message}`
              : message
        setSaveError(
          succeeded > 0 ? `${base} (${totalOps}건 중 ${succeeded}건은 먼저 저장됐어요.)` : base,
        )
      }
    } finally {
      savingRef.current = false
      setSaving(false)
      if (succeeded > 0) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: dictionaryQueries.all(session) }),
          queryClient.invalidateQueries({ queryKey: masterQueries.lists(session) }),
          queryClient.invalidateQueries({ queryKey: dashboardQueries.all(session) }),
        ])
      }
    }
  }

  return {
    version: data?.version ?? null,
    tab,
    setTab: (next: DictionaryType) => {
      if (savingRef.current) return
      pickRequestRef.current += 1
      setPickingCode(false)
      setTab(next)
      setSaveError(null)
      setPickError(null)
      if (panel?.mode === 'edit') setPanel(null)
    },
    query,
    setQuery,
    page: shownPage + 1,
    setPage: (value: number) => setPicked({ tab, query: debouncedQuery, page: value - 1 }),
    totalPages,
    total,
    pageStart: shownPage * shownSize,
    counts,
    entries,
    panel,
    editing,
    openEdit: openEditByCode,
    openAdd: () => {
      if (savingRef.current) return
      pickRequestRef.current += 1
      setPickingCode(false)
      setSaveError(null)
      setPickError(null)
      setPanel({ mode: 'add' })
    },
    closePanel: () => {
      if (savingRef.current) return
      pickRequestRef.current += 1
      setPickingCode(false)
      setSaveError(null)
      setPickError(null)
      setPanel(null)
    },
    pickMasterForEdit,
    pickingCode,
    pickError,
    // TODO: 검토 대기 별칭 API가 생기면 서버 목록으로 연결
    pendingFor: () => EMPTY_PENDING,
    findOwner,
    saveAliases,
    saving,
    saveError,
    isPending: listQuery.isPending,
    isError: listQuery.isError,
    isDenied: data === null,
    /** 한 번이라도 목록을 받음 (0건 응답도). 그 뒤 실패는 갱신 실패로 봄 */
    hasLoaded: data != null,
    isFetching: normalizedQuery !== debouncedQuery || listQuery.isPlaceholderData,
    isRetrying: listQuery.isFetching,
    retry: () => void listQuery.refetch({ cancelRefetch: false }),
  }
}
