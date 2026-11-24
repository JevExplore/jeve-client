import { SearchField } from '@/common/components'

interface ChangeLogHeaderProps {
  query: string
  onQueryChange: (query: string) => void
}

/** 처리 내역 제목 · 검색 */
export default function ChangeLogHeader({ query, onQueryChange }: ChangeLogHeaderProps) {
  return (
    <header className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-title-page text-primary">처리 내역</h1>
        <p className="truncate text-body-large text-secondary">
          검토 승인과 별칭 사전·마스터 데이터 변경 기록이에요. 잘못 처리한 건은 되돌릴 수 있어요.
        </p>
      </div>
      <SearchField
        aria-label="표기 · 코드 · 처리자 검색"
        placeholder="표기 · 코드 · 처리자 검색"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
      />
    </header>
  )
}
