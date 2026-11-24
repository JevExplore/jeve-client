import { useFitRowCount } from '@/common/hooks/useFitRowCount'
import { cn } from '@/common/utils/cn'
import {
  ReviewDetailDrawer,
  ReviewHeader,
  ReviewTable,
  ReviewToolbar,
  REVIEW_PAGE_SIZE,
  reviewKey,
  useReviewQueue,
} from '@/features/review'
import { MOCK_REVIEW_QUEUE } from '@/mocks/review'

/** Figma User2 / Dashboard – 전체 · 역할 · 기술 (232:3499 · 112:1308 · 112:1716) */
export default function ReviewPage() {
  // 큰 화면에서는 표 높이에 맞춰 한 페이지에 더 많이 보여줌
  const [listRef, pageSize] = useFitRowCount<HTMLUListElement>(REVIEW_PAGE_SIZE)
  const queue = useReviewQueue(MOCK_REVIEW_QUEUE, pageSize)
  const { selected } = queue

  return (
    // 오른쪽 상세 패널(360px)이 열리면 그만큼 비워 둠 (패널과 같은 속도로)
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-3 px-7 pb-6 transition-[padding] duration-300 ease-out motion-reduce:transition-none',
        selected && 'pr-97',
      )}
    >
      <ReviewHeader total={queue.counts.all} query={queue.query} onQueryChange={queue.setQuery} />

      <ReviewTable
        toolbar={
          <ReviewToolbar
            tab={queue.tab}
            onTabChange={queue.setTab}
            counts={queue.counts}
            longWaitOnly={queue.longWaitOnly}
            onLongWaitChange={queue.setLongWaitOnly}
            averageConfidence={queue.averageConfidence}
          />
        }
        listRef={listRef}
        items={queue.pageItems}
        selectedKey={selected ? reviewKey(selected) : null}
        leavingKey={queue.leavingKey}
        showType={queue.tab === 'all'}
        onSelect={queue.select}
        total={queue.filteredCount}
        pageStart={queue.pageStart}
        page={queue.page}
        totalPages={queue.totalPages}
        onPageChange={queue.setPage}
      />

      <ReviewDetailDrawer
        item={selected}
        onClose={queue.clearSelection}
        onResolve={(item) => queue.resolve(reviewKey(item))}
        onMove={queue.moveSelection}
      />
    </div>
  )
}
