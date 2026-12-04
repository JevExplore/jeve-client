import { SearchField } from '@/common/components'

interface ChangeLogHeaderProps {
  query: string
  onQueryChange: (query: string) => void
}

/** 처리 내역 제목 · 검색 */
export default function ChangeLogHeader({ query, onQueryChange }: ChangeLogHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-4">
      <h1 className="text-title-page text-primary">처리 내역</h1>
      <SearchField
        aria-label="표기 · 코드 · 처리자 검색"
        placeholder="표기 · 코드 · 처리자 검색"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
      />
    </header>
  )
}
