import { SearchField } from '@/common/components'

interface ReviewHeaderProps {
  total: number
  query: string
  onQueryChange: (query: string) => void
}

/** 검토 대기 제목 · 남은 개수 · 검색 */
export default function ReviewHeader({ total, query, onQueryChange }: ReviewHeaderProps) {
  return (
    <header className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-center gap-2.5">
          <h1 className="text-title-page text-primary">검토 대기</h1>
          <span className="rounded-full bg-brand-subtle px-2 py-0.5 text-small-strong text-brand">
            {total}
          </span>
        </div>
        <p className="truncate text-body-large text-placeholder">
          Jev가 확정하지 못한 표기를 확인하고 승인해 주세요.
        </p>
      </div>
      <SearchField
        aria-label="이름 · 표기 · 코드 검색"
        placeholder="이름 · 표기 · 코드 검색"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
      />
    </header>
  )
}
