import { useState } from 'react'

import { getApiErrorCode, getApiErrorMessage } from '@/api/response'
import { Button } from '@/common/components'
import { useFitRowCount } from '@/common/hooks/useFitRowCount'
import { useAuthStore } from '@/common/stores/auth-store'
import { cn } from '@/common/utils/cn'
import {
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

  if (reviews.isPending) {
    return <PageMessage>검토 대기 목록을 불러오는 중이에요.</PageMessage>
  }
  // 이미 받은 목록이 있으면 갱신이 실패해도 표와 고르던 값을 그대로 둠 (전체 오류 화면은 처음 불러오기 실패만)
  if (reviews.isError && reviews.data === undefined) {
    return (
      <PageMessage>
        검토 대기 목록을 불러오지 못했어요.
        <Button variant="secondary" onClick={() => void reviews.refetch()}>
          다시 불러오기
        </Button>
      </PageMessage>
    )
  }

  // 권한이 없어졌으면(403, 또는 갱신 실패로 끝난 401) 캐시도 null이라 앞 목록을 안 보여줌
  if (reviews.data === null) {
    return <PageMessage>검토 목록에 접근할 수 없어요.</PageMessage>
  }

  return (
    <ReviewQueue
      items={reviews.data}
      reloadFailed={reviews.isRefetchError}
      onReload={() => void reviews.refetch()}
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

function ReviewQueue({
  items,
  reloadFailed,
  onReload,
}: {
  items: ReviewItem[]
  /** 이미 받은 목록이 있는데 다시 받기가 실패함 (409 뒤 재조회 실패 등). 표와 고르던 값은 그대로 둠 */
  reloadFailed: boolean
  onReload: () => void
}) {
  // 큰 화면에서는 표 높이에 맞춰 한 페이지에 더 많이 보여줌
  const [listRef, pageSize] = useFitRowCount<HTMLUListElement>(REVIEW_PAGE_SIZE)
  const queue = useReviewQueue(items, pageSize)
  const { selected } = queue
  const decide = useDecideReview()
  // 실패는 보낸 카드(와 그때 버전)에만 보임. 다른 카드로 옮기면 안 따라감
  const [failure, setFailure] = useState<{ key: string; revision: number; message: string }>()
  // 이 화면 안을 한 번이라도 누르거나 포커스했는지. 그 전에는(막 들어와서 포커스가 없을 때) 단축키를 안 받음
  const [shortcutsArmed, setShortcutsArmed] = useState(false)
  const arm = () => setShortcutsArmed(true)
  const errorMessage =
    failure &&
    selected &&
    reviewKey(selected) === failure.key &&
    selected.decisionRevision === failure.revision
      ? failure.message
      : undefined

  // 보내는 중이거나 처리한 행이 접히는 동안은 어느 카드도 못 보냄 (접히는 사이 연 다음 카드 중복 전송 막기)
  const submitting = decide.isPending || queue.leavingKey !== null

  const resolve = (item: ReviewItem, choices: Record<number, PieceChoice>, addAlias: boolean) => {
    if (submitting || decide.isDecided(item)) return
    setFailure(undefined)
    decide.mutate(
      {
        item,
        decision: toDecision(item, choices, addAlias),
        sessionVersion: useAuthStore.getState().sessionVersion,
      },
      {
        onSuccess: () => {
          // 표에서 접히며 빠짐. 목록 다시 받기(사이드바 개수)는 useDecideReview가 함
          queue.resolve(item)
        },
        onError: (error) => {
          // 그사이 다른 관리자가 처리했거나 원천이 바뀜. 목록 다시 받기는 useDecideReview가 함 (표에 바로 반영)
          if (getApiErrorCode(error) === 'REVIEW4091') return
          setFailure({
            key: reviewKey(item),
            revision: item.decisionRevision,
            message: getApiErrorMessage(error) ?? '보내지 못했어요. 잠시 후 다시 시도해 주세요.',
          })
        },
      },
    )
  }

  return (
    // 오른쪽 상세 패널(360px)이 열리면 그만큼 비워 둠 (패널과 같은 속도로)
    <div
      // 상세 패널 단축키(A 승인 등)는 이 영역 안에 포커스가 있을 때만 (ReviewDetailPanel).
      // armed: 이 영역을 한 번 쓴 뒤에는 승인으로 행이 사라져 포커스가 body로 빠져도 계속 받음
      data-review-shortcuts={shortcutsArmed ? 'armed' : ''}
      onPointerDownCapture={arm}
      onFocusCapture={arm}
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-3 px-7 pb-6 transition-[padding] duration-300 ease-out motion-reduce:transition-none',
        selected && 'pr-97',
      )}
    >
      <ReviewHeader total={queue.counts.all} query={queue.query} onQueryChange={queue.setQuery} />

      {reloadFailed && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-control bg-page px-4 py-2.5 text-small text-error"
        >
          최신 검토 목록을 불러오지 못했어요. 지금 보이는 목록은 오래됐을 수 있어요.
          <Button variant="secondary" onClick={onReload}>
            다시 불러오기
          </Button>
        </div>
      )}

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
        onResolve={resolve}
        onMove={queue.moveSelection}
        submitting={submitting || (selected !== null && decide.isDecided(selected))}
        errorMessage={errorMessage}
      />
    </div>
  )
}
