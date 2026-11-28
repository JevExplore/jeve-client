import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { getApiErrorCode, getApiErrorMessage } from '@/api/response'
import { Button } from '@/common/components'
import { useFitRowCount } from '@/common/hooks/useFitRowCount'
import { cn } from '@/common/utils/cn'
import {
  OPEN_REVIEWS_KEY,
  ReviewDetailDrawer,
  ReviewHeader,
  ReviewTable,
  ReviewToolbar,
  REVIEW_PAGE_SIZE,
  reviewKey,
  toDecision,
  useDecideReview,
  useOpenReviews,
  useReviewQueue,
  type PieceChoice,
  type ReviewItem,
} from '@/features/review'

/** Figma User2 / Dashboard – 전체 · 역할 · 기술 (232:3499 · 112:1308 · 112:1716) */
export default function ReviewPage() {
  const reviews = useOpenReviews()
  // 다른 곳에서 먼저 처리돼서(409) 목록을 새로 받으면 표 상태(탭 · 선택 · 페이지)도 새로 시작
  const [generation, setGeneration] = useState(0)

  if (reviews.isPending) {
    return <PageMessage>검토 대기 목록을 불러오는 중이에요.</PageMessage>
  }
  if (reviews.isError) {
    return (
      <PageMessage>
        검토 대기 목록을 불러오지 못했어요.
        <Button variant="secondary" onClick={() => void reviews.refetch()}>
          다시 불러오기
        </Button>
      </PageMessage>
    )
  }

  return (
    <ReviewQueue
      key={generation}
      items={reviews.data}
      onReload={async () => {
        await reviews.refetch()
        setGeneration((g) => g + 1)
      }}
    />
  )
}

function PageMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-body-lead text-placeholder">
      {children}
    </div>
  )
}

function ReviewQueue({ items, onReload }: { items: ReviewItem[]; onReload: () => Promise<void> }) {
  // 큰 화면에서는 표 높이에 맞춰 한 페이지에 더 많이 보여줌
  const [listRef, pageSize] = useFitRowCount<HTMLUListElement>(REVIEW_PAGE_SIZE)
  const queue = useReviewQueue(items, pageSize)
  const { selected } = queue
  const queryClient = useQueryClient()
  const decide = useDecideReview()
  const [errorMessage, setErrorMessage] = useState<string>()

  const resolve = (item: ReviewItem, choices: Record<number, PieceChoice>, addAlias: boolean) => {
    setErrorMessage(undefined)
    decide.mutate(
      { item, decision: toDecision(item, choices, addAlias) },
      {
        onSuccess: () => {
          queue.resolve(reviewKey(item))
          // 사이드바 개수도 줄게 캐시에서 뺌 (화면 표는 위에서 이미 빼는 중)
          queryClient.setQueryData(OPEN_REVIEWS_KEY, (cards: { taskId: number }[] | undefined) =>
            cards?.filter((card) => card.taskId !== item.taskId),
          )
        },
        onError: (error) => {
          if (getApiErrorCode(error) === 'REVIEW4091') {
            // 그사이 다른 관리자가 처리했거나 원천이 바뀜. 최신 목록으로
            void onReload()
            return
          }
          setErrorMessage(
            getApiErrorMessage(error) ?? '보내지 못했어요. 잠시 후 다시 시도해 주세요.',
          )
        },
      },
    )
  }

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
        onSelect={(key) => {
          setErrorMessage(undefined)
          queue.select(key)
        }}
        total={queue.filteredCount}
        pageStart={queue.pageStart}
        page={queue.page}
        totalPages={queue.totalPages}
        onPageChange={queue.setPage}
      />

      <ReviewDetailDrawer
        item={selected}
        onClose={queue.clearSelection}
        onResolve={resolve}
        onMove={queue.moveSelection}
        submitting={decide.isPending}
        errorMessage={errorMessage}
      />
    </div>
  )
}
