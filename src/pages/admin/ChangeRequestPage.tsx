import type { ReactNode } from 'react'

import { Button, ReloadFailedAlert } from '@/common/components'
import { useFitRowCount } from '@/common/hooks/useFitRowCount'
import {
  ChangeRequestTable,
  REVIEW_PAGE_SIZE,
  ReviewHeader,
  useChangeRequestList,
  useChangeRequests,
  type ChangeRequestItem,
} from '@/features/review'

/** 처음 불러오는 중에 넘기는 빈 목록 (그릴 때마다 새 배열이 되지 않게) */
const NO_ITEMS: ChangeRequestItem[] = []

/**
 * Figma User2 / 수정 요청 (511:6744) — 작성자에게 수정을 요청해 둔 카드 (읽기 전용).
 * 작성자가 원천을 고치면 정규화 서버가 새 카드로 검토 대기에 다시 올림
 */
export default function ChangeRequestPage() {
  const requests = useChangeRequests()

  // 처음 불러오기 실패 · 권한 없음이어도 제목 · 탭 · 표 틀은 그대로 두고 표 안에만 알림.
  // 이미 받은 목록이 있으면 갱신이 실패해도 표를 그대로 둠 (표 안 열 이름 위 ReloadFailedAlert)
  const failure =
    requests.data === null ? (
      '검토 목록에 접근할 수 없어요.'
    ) : requests.isError && requests.data === undefined ? (
      <>
        수정 요청 목록을 불러오지 못했어요.
        <Button variant="secondary" onClick={() => void requests.refetch()}>
          다시 불러오기
        </Button>
      </>
    ) : undefined

  return (
    <ChangeRequestList
      items={requests.data ?? NO_ITEMS}
      loading={requests.isPending}
      failure={failure}
      reloadFailed={requests.isRefetchError && requests.data !== null}
      onReload={() => void requests.refetch()}
    />
  )
}

/**
 * 머리 · 표. 행 수는 목록을 그리는 이 컴포넌트에서 잼 (오류 화면 뒤 다시 불러와 목록이 새로 생겨도 새 목록을 잼)
 * @param loading 처음 불러오는 중. 목록이 와야 아는 숫자는 숨기고 표 줄은 스켈레톤
 */
function ChangeRequestList({
  items,
  loading,
  failure,
  reloadFailed,
  onReload,
}: {
  items: ChangeRequestItem[]
  loading: boolean
  /** 목록을 못 받음 — 표 안에 보일 알림 */
  failure?: ReactNode
  /** 이미 받은 목록이 있는데 다시 받기가 실패함 (수정 요청을 보낸 뒤 재조회 실패 등). 표는 그대로 둠 */
  reloadFailed: boolean
  onReload: () => void
}) {
  // 큰 화면에서는 표 높이에 맞춰 한 페이지에 더 많이 보여줌
  const [listRef, pageSize] = useFitRowCount<HTMLUListElement>(REVIEW_PAGE_SIZE)
  const list = useChangeRequestList(items, pageSize)
  // 처음 불러오는 중이거나 못 받았으면 숫자를 숨기고 검색을 못 씀
  const blocked = loading || failure !== undefined

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-7 pt-7 pb-6">
      <ReviewHeader
        title="수정 요청"
        description="작성자에게 수정을 요청한 표기예요. 작성자가 원천을 고치면 검토 대기에 다시 올라와요."
        total={blocked ? null : list.counts.all}
        query={list.query}
        searchLabel="이름 · 표기 · 코드 · 메모 · 보낸 사람 검색"
        searchPlaceholder="이름 · 표기 · 메모 검색"
        onQueryChange={list.setQuery}
        searchDisabled={blocked}
      />
      <ChangeRequestTable
        loading={loading}
        failure={failure}
        notice={reloadFailed && <ReloadFailedAlert listName="수정 요청 목록" onReload={onReload} />}
        listRef={listRef}
        tab={list.tab}
        onTabChange={list.setTab}
        counts={list.counts}
        items={list.pageItems}
        total={list.filteredCount}
        pageStart={list.pageStart}
        page={list.page}
        totalPages={list.totalPages}
        onPageChange={list.setPage}
      />
    </div>
  )
}
