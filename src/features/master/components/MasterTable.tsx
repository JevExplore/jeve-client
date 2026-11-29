import { useLayoutEffect, useRef, type ReactNode } from 'react'

import { Button, Pagination, Skeleton, Tabs, type TabOption } from '@/common/components'
import { useShowAfter } from '@/common/hooks/useShowAfter'
import { cn } from '@/common/utils/cn'

import { MASTER_TYPE_LABEL, MASTER_TYPES, type MasterEntry, type MasterType } from '../types'

/** 이만큼(ms) 넘게 걸릴 때만 스켈레톤을 보임 */
const SKELETON_DELAY_MS = 200

/** 스켈레톤 줄의 [이름, 분류] 막대 너비. 줄마다 조금씩 달라야 실제 표처럼 보임 */
const SKELETON_ROWS = [
  ['w-2/3', 'w-40'],
  ['w-1/2', 'w-32'],
  ['w-3/4', 'w-44'],
  ['w-2/5', 'w-28'],
  ['w-3/5', 'w-36'],
  ['w-1/2', 'w-40'],
  ['w-2/3', 'w-32'],
  ['w-2/5', 'w-44'],
  ['w-3/4', 'w-28'],
  ['w-3/5', 'w-44'],
] as const

interface MasterTableProps {
  tab: MasterType
  onTabChange: (tab: MasterType) => void
  /** 탭 숫자. 아직 없거나 불러오기 실패면 null (숫자를 안 보임) */
  counts: Record<MasterType, number> | null
  /** 이 페이지 줄 */
  entries: MasterEntry[]
  /** 검색어 (빈 목록 안내 문구를 고를 때) */
  query: string
  /** 검색어 · 종류에 맞는 전체 개수 */
  total: number
  /** 이 페이지 첫 줄의 순번 (0부터) */
  pageStart: number
  /** 1부터 */
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  /** 처음 불러오는 중 */
  loading: boolean
  /** 불러오기 실패 */
  failed: boolean
  /** 접근 권한 없음 (401 갱신 실패, 403) */
  denied: boolean
  onRetry: () => void
  /** 다시 불러오는 중 (버튼을 막고 문구를 바꿈) */
  retrying: boolean
  /** 탭 · 검색어 · 페이지를 바꿔서 새로 받는 중 (앞 결과를 흐리게) */
  stale: boolean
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
  query,
  total,
  pageStart,
  page,
  totalPages,
  onPageChange,
  loading,
  failed,
  denied,
  onRetry,
  retrying,
  stale,
}: MasterTableProps) {
  const listRef = useRef<HTMLUListElement>(null)

  // 새 목록이 보이면 맨 위로 (끝까지 내린 뒤 다음 페이지를 눌러도 새 페이지 첫 줄부터 보이게)
  useLayoutEffect(() => {
    if (!stale && listRef.current) listRef.current.scrollTop = 0
  }, [entries, stale])

  const tabs: TabOption<MasterType>[] = MASTER_TYPES.map((type) => ({
    value: type,
    label: MASTER_TYPE_LABEL[type],
    count: counts?.[type],
  }))

  const range = total === 0 ? '0건' : `${total}건 중 ${pageStart + 1}–${pageStart + entries.length}`

  // 처음 불러오는 중이거나, 보여 줄 앞 결과가 빈 목록인데 새로 받는 중이면 스켈레톤 줄
  // (앞 검색 0건에서 검색어를 지웠을 때 '아직 등록된 항목이 없어요'가 잘못 뜨지 않게)
  const waiting = loading || (stale && entries.length === 0 && !failed && !denied)
  // 응답이 빠르면 번쩍이지 않게 잠깐 뒤에 보임
  const showSkeleton = useShowAfter(waiting, SKELETON_DELAY_MS)

  // 실패 · 권한 없음 · 빈 목록이면 표 대신 안내 한 줄
  let message: ReactNode = null
  if (failed)
    message = (
      <>
        마스터 데이터를 불러오지 못했어요.
        <Button variant="secondary" size="small" onClick={onRetry} disabled={retrying}>
          {retrying ? '불러오는 중…' : '다시 불러오기'}
        </Button>
      </>
    )
  else if (denied) message = '마스터 데이터에 접근할 수 없어요.'
  else if (!waiting && entries.length === 0)
    message = query.trim() ? '맞는 항목이 없어요.' : '아직 등록된 항목이 없어요.'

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

      <ul
        ref={listRef}
        aria-busy={waiting || stale}
        className={cn(
          'min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto transition-opacity',
          // 앞 결과를 흐리게. 스켈레톤일 때는 그대로
          stale && !waiting && 'opacity-60',
        )}
      >
        {waiting ? (
          <>
            {/* 화면 읽기 도구는 이 한 줄만 읽음 (스켈레톤은 aria-hidden) */}
            <li className="sr-only">마스터 데이터를 불러오는 중이에요.</li>
            {showSkeleton &&
              SKELETON_ROWS.map(([name, category]) => (
                <li
                  // 줄마다 [이름, 분류] 너비 조합이 달라서 키로 씀
                  key={`${name} ${category}`}
                  aria-hidden
                  className="flex items-center gap-4 border-b border-subtle px-5 py-3"
                >
                  <span className="w-16 shrink-0">
                    <Skeleton className="w-12" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <Skeleton className={name} />
                  </span>
                  <span className="w-62.5 shrink-0">
                    <Skeleton className={category} />
                  </span>
                  {/* 실제 행과 같은 높이(h-7) */}
                  <span className="flex h-7 w-16 shrink-0 items-center justify-end">
                    <Skeleton className="w-10" />
                  </span>
                </li>
              ))}
          </>
        ) : message ? (
          <li
            role={failed ? 'alert' : undefined}
            className="flex flex-col items-center gap-3 py-16 text-center text-body text-placeholder"
          >
            {message}
          </li>
        ) : (
          entries.map((entry) => (
            <li
              key={entry.code}
              className="flex items-center gap-4 border-b border-subtle px-5 py-3"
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
                {entry.aliasCount !== null ? `별칭 ${entry.aliasCount}` : '–'}
              </span>
            </li>
          ))
        )}
      </ul>

      {!waiting && !failed && !denied && (
        <footer className="flex items-center justify-between border-t border-subtle px-5 py-3">
          <span className="text-small text-placeholder">{range}</span>
          {/* 흐린 동안(새로 받는 중)은 앞 목록 기준 번호라 막음. 탭을 바꾼 직후 앞 탭의 5페이지를 새 탭에 요청하지 않게 */}
          <Pagination
            page={page}
            totalPages={totalPages}
            onChange={onPageChange}
            disabled={stale}
          />
        </footer>
      )}
    </section>
  )
}
