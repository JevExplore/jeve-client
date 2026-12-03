import { Button } from '@/common/components'

/** 이미 받은 목록이 있는데 다시 받기가 실패함. 표 · 검색 · 페이지는 그대로 두고 위에 안내와 다시 불러오기 */
export default function ReloadFailedAlert({
  listName,
  onReload,
}: {
  /** 예: 검토 목록, 수정 요청 목록 */
  listName: string
  onReload: () => void
}) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 rounded-control bg-page px-4 py-2.5 text-small text-error"
    >
      최신 {listName}을 불러오지 못했어요. 지금 보이는 목록은 오래됐을 수 있어요.
      <Button variant="secondary" onClick={onReload}>
        다시 불러오기
      </Button>
    </div>
  )
}
