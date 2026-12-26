import { useState, type ReactNode } from 'react'

import { getApiErrorCode, getApiErrorMessage } from '@/api/response'
import type { ReviewDecision } from '@/api/reviews'
import { Button, Icon, ReloadFailedAlert } from '@/common/components'
import { useFitRowCount } from '@/common/hooks/useFitRowCount'
import { useAuthStore } from '@/common/stores/auth-store'
import { cn } from '@/common/utils/cn'
import { objectParticle } from '@/common/utils/korean'
import type { CreateMasterResult } from '@/features/master'
import {
  ReviewDetailDrawer,
  ReviewHeader,
  ReviewTable,
  ReviewToolbar,
  REVIEW_PAGE_SIZE,
  reviewKey,
  isDecisionTimeout,
  useDecideReview,
  useOpenReviews,
  useReviewQueue,
  type ReviewItem,
} from '@/features/review'

/** 처음 불러오는 중에 넘기는 빈 목록. 그릴 때마다 새 배열이면 useReviewQueue가 새 목록으로 보고 계속 다시 그림 */
const NO_ITEMS: ReviewItem[] = []

/** Figma User2 / Dashboard – 전체 · 역할 · 기술 (232:3499 · 112:1308 · 112:1716) */
export default function ReviewPage() {
  const reviews = useOpenReviews()

  // 처음 불러오기 실패 · 권한 없음이어도 제목 · 탭 · 표 틀은 그대로 두고 표 안에만 알림.
  // 이미 받은 목록이 있으면 갱신이 실패해도 표와 고르던 값을 그대로 둠 (표 안 열 이름 위 ReloadFailedAlert)
  // 권한이 없어졌으면(403, 또는 갱신 실패로 끝난 401) 캐시도 null이라 앞 목록을 안 보여줌
  const loadFailure =
    reviews.data === null ? (
      '검토 목록에 접근할 수 없어요.'
    ) : reviews.isError && reviews.data === undefined ? (
      <>
        검토 대기 목록을 불러오지 못했어요.
        <Button variant="secondary" onClick={() => void reviews.refetch()}>
          다시 불러오기
        </Button>
      </>
    ) : undefined

  // 처음 불러오는 중에도 제목 · 탭 · 열 이름은 그대로 그리고 표 줄만 스켈레톤 (Figma 불러오는 중 · A 뼈대 480:7279).
  // 목록이 오면 key가 바뀌어 새로 그림 (첫 카드를 여는 등 처음 상태를 받은 목록 기준으로 잡음)
  const loading = reviews.isPending
  return (
    <ReviewQueue
      key={loading || loadFailure !== undefined ? 'loading' : 'ready'}
      items={reviews.data ?? NO_ITEMS}
      loading={loading}
      loadFailure={loadFailure}
      reloadFailed={reviews.isRefetchError && reviews.data !== null}
      onReload={() => void reviews.refetch()}
    />
  )
}

function ReviewQueue({
  items,
  loading,
  loadFailure,
  reloadFailed,
  onReload,
}: {
  items: ReviewItem[]
  /** 목록을 처음 불러오는 중. 목록이 와야 아는 숫자는 숨기고 표 줄은 스켈레톤 */
  loading: boolean
  /** 목록을 못 받음 — 표 안에 보일 알림 */
  loadFailure?: ReactNode
  /** 이미 받은 목록이 있는데 다시 받기가 실패함 (409 뒤 재조회 실패 등). 표와 고르던 값은 그대로 둠 */
  reloadFailed: boolean
  onReload: () => void
}) {
  // 큰 화면에서는 표 높이에 맞춰 한 페이지에 더 많이 보여줌
  const [listRef, pageSize] = useFitRowCount<HTMLUListElement>(REVIEW_PAGE_SIZE)
  const queue = useReviewQueue(items, pageSize)
  // 처음 불러오는 중이거나 못 받았으면 숫자를 숨기고 검색 · 탭을 못 씀
  const blocked = loading || loadFailure !== undefined
  const { selected } = queue
  const decide = useDecideReview()
  // 실패는 보낸 카드(와 그때 버전)에만 보임. 다른 카드로 옮기면 안 따라감
  const [failure, setFailure] = useState<{ key: string; revision: number; message: string }>()
  /** 마스터 고르기 안에서 새 마스터를 만들었을 때 결과 안내 (저장 중 카드가 사라져도 남게 목록이 소유) */
  const [masterNotice, setMasterNotice] = useState<string | null>(null)
  const errorMessage =
    failure &&
    selected &&
    reviewKey(selected) === failure.key &&
    selected.decisionRevision === failure.revision
      ? failure.message
      : undefined

  // 보내는 중이거나 처리한 행이 접히는 동안은 어느 카드도 못 보냄 (접히는 사이 연 다음 카드 중복 전송 막기)
  const submitting = decide.isPending || queue.leavingKey !== null

  const handleMasterSaved = ({ created, aliasError }: CreateMasterResult) => {
    setMasterNotice(
      aliasError ?? `${created.code} ${created.name}${objectParticle(created.name)} 추가했어요.`,
    )
  }

  const handleMasterSaveUnknown = () => {
    setMasterNotice(
      '등록 여부를 확인하지 못했어요. 다시 추가하기 전에 마스터 목록에서 이름을 확인해 주세요.',
    )
  }

  // 결정 값은 상세 패널이 만듦 (마스터에서 직접 고른 프로젝트처럼 패널에만 있는 값이 있어서)
  const resolve = (item: ReviewItem, decision: ReviewDecision) => {
    if (submitting || decide.isDecided(item)) return
    setFailure(undefined)
    decide.mutate(
      {
        item,
        decision,
        sessionVersion: useAuthStore.getState().sessionVersion,
      },
      {
        onSuccess: () => {
          // 표에서 접히며 빠짐. 목록 다시 받기(사이드바 개수)는 useDecideReview가 함
          queue.resolve(item)
        },
        onError: (error) => {
          // 그사이 다른 관리자가 처리했거나 원천이 바뀜. 목록 다시 받기는 useDecideReview가 함 (표에 바로 반영)
          // 정규화 워커가 마스터 추가 뒤 재판정으로 카드를 먼저 닫은 경우도 여기로 옴 → 말없이 넘어가지 않게 안내하고 다음 카드를 엶
          if (getApiErrorCode(error) === 'REVIEW4091') {
            setMasterNotice('이미 처리됐거나 바뀐 카드라 목록을 새로 불러왔어요.')
            queue.resolve(item, { gone: true })
            return
          }
          setFailure({
            key: reviewKey(item),
            revision: item.decisionRevision,
            message: isDecisionTimeout(error)
              ? '응답이 늦어 저장됐는지 확인하지 못했어요. 목록을 다시 불러오는 중이니 확인해 주세요.'
              : (getApiErrorMessage(error) ?? '보내지 못했어요. 잠시 후 다시 시도해 주세요.'),
          })
        },
      },
    )
  }

  return (
    // 오른쪽 상세 패널(360px)이 열리면 그만큼 비워 둠 (패널과 같은 속도로)
    <div
      // 상세 패널 단축키(A 승인 등)는 이 영역 안에 포커스가 있을 때만 (ReviewDetailPanel)
      data-review-shortcuts
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-3 px-7 pt-7 pb-6 transition-[padding] duration-300 ease-out motion-reduce:transition-none',
        selected && 'pr-97',
      )}
    >
      <ReviewHeader
        total={blocked ? null : queue.counts.all}
        query={queue.query}
        onQueryChange={queue.setQuery}
        searchDisabled={blocked}
      />

      {masterNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-control bg-page px-4 py-2.5 text-body-medium text-secondary"
        >
          <span>{masterNotice}</span>
          <button
            type="button"
            aria-label="알림 닫기"
            onClick={() => setMasterNotice(null)}
            className="flex rounded-xs text-icon-default transition-colors hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus"
          >
            <Icon name="x" size={16} />
          </button>
        </div>
      )}

      <ReviewTable
        toolbar={
          <ReviewToolbar
            tab={queue.tab}
            onTabChange={queue.setTab}
            counts={blocked ? null : queue.counts}
            longWaitOnly={queue.longWaitOnly}
            onLongWaitChange={queue.setLongWaitOnly}
            confidence={queue.confidence}
            onConfidenceChange={queue.setConfidence}
            averageConfidence={blocked ? null : queue.averageConfidence}
          />
        }
        loading={loading}
        failure={loadFailure}
        notice={reloadFailed && <ReloadFailedAlert listName="검토 목록" onReload={onReload} />}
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
        onMasterSaved={handleMasterSaved}
        onMasterSaveUnknown={handleMasterSaveUnknown}
        submitting={submitting || (selected !== null && decide.isDecided(selected))}
        errorMessage={errorMessage}
      />
    </div>
  )
}
