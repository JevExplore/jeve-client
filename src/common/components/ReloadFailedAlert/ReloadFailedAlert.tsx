import Button from '@/common/components/Button/Button'

/**
 * 이미 받은 목록이 있는데 다시 받기가 실패함. 표 · 검색 · 페이지는 그대로 두고 표 카드 안 열 이름 위에 안내와 다시 불러오기.
 * 목록이 아예 없을 때(처음 불러오기 실패)는 표 행 자리에 문구 + 다시 불러오기 (각 표의 failure)
 */
export default function ReloadFailedAlert({
  listName,
  onReload,
  reloading = false,
}: {
  /** 예: 검토 목록, 수정 요청 목록, 처리 내역 */
  listName: string
  onReload: () => void
  /** 다시 불러오는 중이면 버튼을 막음 */
  reloading?: boolean
}) {
  return (
    <div
      role="alert"
      className="mb-3 flex items-center justify-between gap-3 rounded-control bg-page px-4 py-2.5 text-small text-error"
    >
      최신 {listName}을 불러오지 못했어요. 지금 보이는 목록은 오래됐을 수 있어요.
      <Button variant="secondary" disabled={reloading} onClick={onReload}>
        다시 불러오기
      </Button>
    </div>
  )
}
