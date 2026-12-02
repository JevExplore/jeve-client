import { MasterHeader, MasterTable, useMasterData } from '@/features/master'

/**
 * Figma User2 / Master (116:2151) — 서버 마스터 목록 (읽기만)
 * 추가 API가 아직 없어서 '새 항목' 버튼은 안 보임. API가 나오면 MasterAddPanel을 다시 붙임
 */
export default function MasterPage() {
  const master = useMasterData()

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-7 pt-7 pb-6">
      <MasterHeader query={master.query} onQueryChange={master.setQuery} />

      <MasterTable
        tab={master.tab}
        onTabChange={master.setTab}
        counts={master.counts}
        entries={master.entries}
        query={master.query}
        total={master.total}
        pageStart={master.pageStart}
        page={master.page}
        totalPages={master.totalPages}
        onPageChange={master.setPage}
        loading={master.isPending}
        failed={master.isError}
        denied={master.isDenied}
        onRetry={master.retry}
        retrying={master.isRetrying}
        stale={master.isFetching}
      />
    </div>
  )
}
