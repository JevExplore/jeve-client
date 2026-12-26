import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { getConfidenceLevel, type ConfidenceLevel, type ReviewType } from '@/common/types/review'

import { waitingDays } from '../adapter'
import type { ReviewItem } from '../types'
import { matchesQuery, reviewKey, versionKey } from '../utils'

export type ReviewTab = 'all' | ReviewType

/** 한 페이지 행 수 기본값 (Figma 1440×900 시안의 9건). 실제로는 표 높이에 맞춰 바뀜 */
export const DEFAULT_PAGE_SIZE = 9
/** '3일 이상' 필터 기준 */
export const LONG_WAIT_DAYS = 3
/** 처리한 행이 접히며 사라지는 시간 — ReviewTable의 transition 시간도 이 값을 씀 */
export const ROW_EXIT_MS = 200

/**
 * 검토 대기 목록 — 탭 · 검색 · 오래된 항목 필터 · 페이지 · 선택 · 처리.
 * 목록은 받은 그대로 씀 (다시 불러오면 바로 반영). 처리한 항목만 여기서 빼 둠 (서버 목록이 갱신될 때까지)
 */
export function useReviewQueue(sourceItems: ReviewItem[], pageSize = DEFAULT_PAGE_SIZE) {
  const [removedKeys, setRemovedKeys] = useState<ReadonlySet<string>>(() => new Set())
  // 서버 목록이 새로 오면 그 목록이 기준. 여기서 빼 둔 것도 비움 (다시 열린 카드가 숨지 않게)
  const [lastSource, setLastSource] = useState(sourceItems)
  if (sourceItems !== lastSource) {
    setLastSource(sourceItems)
    setRemovedKeys(new Set())
  }
  // 처리한 카드 버전만 뺌. 같은 카드가 새 버전으로 다시 열리면 그대로 보임
  const items = useMemo(
    () => sourceItems.filter((i) => !removedKeys.has(versionKey(i))),
    [sourceItems, removedKeys],
  )
  const [tab, setTab] = useState<ReviewTab>('all')
  const [query, setQuery] = useState('')
  const [longWaitOnly, setLongWaitOnly] = useState(false)
  const [confidence, setConfidence] = useState<'all' | ConfidenceLevel>('all')
  const [page, setPage] = useState(1)
  const [selectedKey, setSelectedKey] = useState<string | null>(() =>
    sourceItems[0] ? reviewKey(sourceItems[0]) : null,
  )
  /** 처리돼서 사라지는 중인 행 (versionKey) */
  const [leavingKey, setLeavingKey] = useState<string | null>(null)
  const exitTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  // '3일 이상' 기준 시각. 화면을 열어 둔 동안에도 1분마다 갱신
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const isLongWait = useCallback(
    (item: ReviewItem) => waitingDays(item, now) >= LONG_WAIT_DAYS,
    [now],
  )

  /** 처리한 뒤 다음 카드로 넘어간 횟수 */
  const [advanced, setAdvanced] = useState(0)
  // 처리한 행이 사라지며 포커스가 body로 빠졌으면 다음 카드 상세 패널로 (키보드로 이어서 검토, 단축키 범위 안에 머묾)
  // 패널은 카드마다 새로 만들어져서 다음 카드가 그려진 뒤에 옮김. 먼저 옮기면 옛 패널과 같이 포커스가 사라짐
  useLayoutEffect(() => {
    if (advanced === 0 || document.activeElement !== document.body) return
    document.querySelector<HTMLElement>('[data-review-panel]')?.focus({ preventScroll: true })
  }, [advanced])

  // 화면을 떠나면 사라지는 중이던 행의 타이머도 정리
  useEffect(() => () => clearTimeout(exitTimerRef.current), [])

  const counts = useMemo(
    () => ({
      all: items.length,
      project: items.filter((i) => i.type === 'project').length,
      role: items.filter((i) => i.type === 'role').length,
      tech: items.filter((i) => i.type === 'tech').length,
      longWait: items.filter(isLongWait).length,
    }),
    [items, isLongWait],
  )

  const filtered = useMemo(
    () =>
      items.filter(
        (i) =>
          (tab === 'all' || i.type === tab) &&
          (!longWaitOnly || isLongWait(i)) &&
          (confidence === 'all' || getConfidenceLevel(i.confidence) === confidence) &&
          matchesQuery(i, query),
      ),
    [items, tab, longWaitOnly, confidence, query, isLongWait],
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageStart = (currentPage - 1) * pageSize
  const pageItems = filtered.slice(pageStart, pageStart + pageSize)

  const averageConfidence = filtered.length
    ? Math.round(filtered.reduce((acc, i) => acc + i.confidence, 0) / filtered.length)
    : 0

  // 상세 패널은 지금 표에 보이는 카드만. 탭·검색·페이지를 바꿔 표에서 빠진 카드는 닫혀서 단축키로도 못 보냄
  const selected = pageItems.find((i) => reviewKey(i) === selectedKey) ?? null
  // 행이 접힌 뒤(타이머) 다음 카드를 고를 때 그 시점의 목록을 씀. 저장 중에 탭을 바꿨으면 바뀐 목록 기준
  const filteredRef = useRef(filtered)
  useLayoutEffect(() => {
    filteredRef.current = filtered
  }, [filtered])

  // 탭 · 필터 · 검색이 바뀌면 첫 페이지로
  const resetPage =
    <T>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value)
      setPage(1)
    }

  /** 지금 보이는 페이지에서 위 · 아래 항목으로 */
  const moveSelection = (step: 1 | -1) => {
    if (pageItems.length === 0) return
    const index = pageItems.findIndex((i) => reviewKey(i) === selectedKey)
    const next = pageItems[Math.min(Math.max(index + step, 0), pageItems.length - 1)]
    setSelectedKey(reviewKey(next))
  }

  /**
   * 처리한 항목은 접히며 사라진 뒤 목록에서 빠지고, 그다음에 다음 항목을 연다.
   * 다른 관리자가 먼저 처리한 카드(gone)는 목록에서 이미 빠져서 기다리지 않고 바로 넘어감.
   * 다음 항목을 먼저 고르면 선택 표시가 한 칸 내려갔다가 행과 함께 다시 올라와서 흔들려 보임
   */
  const resolve = (item: ReviewItem, { gone = false } = {}) => {
    if (leavingKey) return
    const key = reviewKey(item)
    const removed = versionKey(item)
    // 보낸 시점의 옆 카드. 접힐 때쯤엔 캐시에서 이 카드가 먼저 빠져 있을 수 있어서 미리 잡아 둠
    const submitIndex = filtered.findIndex((i) => reviewKey(i) === key)
    const neighborAtSubmit = filtered[submitIndex + 1] ?? filtered[submitIndex - 1]
    setLeavingKey(removed)

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    exitTimerRef.current = setTimeout(
      () => {
        const list = filteredRef.current
        const index = list.findIndex((i) => reviewKey(i) === key)
        // 아직 목록에 있으면 지금 목록 기준 옆 카드. 이미 빠졌으면(캐시 갱신) 보낸 시점 옆 카드가 지금 목록에 있을 때만.
        // 그사이 탭·검색을 바꿔서 그 카드도 안 보이면 자동으로 안 엶
        const next =
          index !== -1
            ? (list[index + 1] ?? list[index - 1])
            : list.find((i) => neighborAtSubmit && reviewKey(i) === reviewKey(neighborAtSubmit))
        // 그사이 같은 카드의 새 버전이 들어왔으면 그 카드는 남으니 선택도 그대로
        const replaced = index !== -1 && versionKey(list[index]) !== removed
        setRemovedKeys((prev) => new Set(prev).add(removed))
        // 응답을 기다리는 사이 다른 카드를 열었거나 닫았으면 그 선택을 그대로 둠
        if (!replaced) {
          setSelectedKey((current) => (current === key ? (next ? reviewKey(next) : null) : current))
          if (next) setAdvanced((count) => count + 1)
        }
        setLeavingKey(null)
      },
      gone || reduceMotion ? 0 : ROW_EXIT_MS,
    )
  }

  return {
    counts,
    tab,
    setTab: resetPage(setTab),
    query,
    setQuery: resetPage(setQuery),
    longWaitOnly,
    setLongWaitOnly: resetPage(setLongWaitOnly),
    confidence,
    setConfidence: resetPage(setConfidence),
    page: currentPage,
    setPage,
    totalPages,
    pageItems,
    pageStart,
    filteredCount: filtered.length,
    averageConfidence,
    selected,
    leavingKey,
    select: setSelectedKey,
    clearSelection: () => setSelectedKey(null),
    moveSelection,
    resolve,
  }
}
