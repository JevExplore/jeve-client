import { useState } from 'react'

import { Button, ReloadFailedAlert, SidePanel } from '@/common/components'
import { useFitRowCount } from '@/common/hooks/useFitRowCount'
import { cn } from '@/common/utils/cn'
import {
  CHANGE_LOG_PAGE_SIZE,
  ChangeLogDetail,
  ChangeLogHeader,
  ChangeLogTable,
  useChangesData,
  type ChangeLogEntry,
} from '@/features/change-log'

/** Figma User2 / 처리 내역 (236:3710) */
export default function ChangeLogPage() {
  // 큰 화면에서는 표 높이에 맞춰 한 페이지에 더 많이 보여줌
  const [listRef, pageSize] = useFitRowCount<HTMLUListElement>(CHANGE_LOG_PAGE_SIZE)
  const log = useChangesData(pageSize)
  const { selected } = log

  // 닫히는 동안에도 마지막 기록을 보여줘야 해서 기억해 둠
  const [shown, setShown] = useState<ChangeLogEntry | null>(selected)
  if (selected && selected !== shown) setShown(selected)

  return (
    // 오른쪽 패널(360px)이 열리면 그만큼 비워 둠 (패널과 같은 속도로)
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-3 px-7 pt-7 pb-6 transition-[padding] duration-300 ease-out motion-reduce:transition-none',
        selected && 'pr-97',
      )}
    >
      <ChangeLogHeader query={log.query} onQueryChange={log.setQuery} />

      <ChangeLogTable
        tab={log.tab}
        onTabChange={log.setTab}
        counts={log.hasLoaded ? log.counts : null}
        filters={log.filters}
        onFilterChange={log.setFilter}
        actors={log.actors}
        isFiltered={log.isFiltered}
        listRef={listRef}
        items={log.pageItems}
        selectedId={selected?.id ?? null}
        onSelect={log.select}
        total={log.filteredCount}
        pageStart={log.pageStart}
        page={log.page}
        totalPages={log.totalPages}
        onPageChange={log.setPage}
        hasMore={log.hasMore}
        canLoadMore={log.canLoadMore}
        isLoadingMore={log.isLoadingMore}
        loading={log.isPending}
        failure={
          log.isDenied ? (
            '처리 내역을 볼 권한이 없어요.'
          ) : log.isError && !log.hasLoaded ? (
            <>
              처리 내역을 불러오지 못했어요.
              <Button variant="secondary" disabled={log.isRetrying} onClick={log.retry}>
                다시 불러오기
              </Button>
            </>
          ) : undefined
        }
        notice={
          log.isError &&
          !log.isDenied &&
          log.hasLoaded && (
            <ReloadFailedAlert
              listName="처리 내역"
              reloading={log.isRetrying}
              onReload={log.retry}
            />
          )
        }
      />

      <SidePanel open={selected !== null} aria-label="처리 내역 상세">
        {shown && (
          <ChangeLogDetail
            key={shown.id}
            entry={shown}
            active={selected !== null}
            onClose={log.clearSelection}
          />
        )}
      </SidePanel>
    </div>
  )
}
