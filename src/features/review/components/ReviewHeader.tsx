import { SearchField } from '@/common/components'

interface ReviewHeaderProps {
  /** 기본은 검토 대기. 수정 요청 화면도 같은 틀을 씀 */
  title?: string
  description?: string
  /** 남은 개수. 목록을 처음 불러오는 중이면 null (숫자를 안 보임) */
  total: number | null
  query: string
  /** 검색창이 찾는 범위 (화면 읽기 도구용). 기본은 검토 대기 */
  searchLabel?: string
  /** 검색창 안 글자. 검색창 폭에서 안 잘리게 짧게. 없으면 searchLabel */
  searchPlaceholder?: string
  onQueryChange: (query: string) => void
  /** 처음 불러오는 중이면 검색창을 잠금 (목록이 오면 화면을 새로 그려서 입력이 사라짐) */
  searchDisabled?: boolean
}

/** 검토 대기 · 수정 요청 제목 · 개수 · 검색 */
export default function ReviewHeader({
  title = '검토 대기',
  description = 'Jev가 확정하지 못한 표기를 확인하고 승인해 주세요.',
  total,
  query,
  searchLabel = '이름 · 표기 · 코드 검색',
  searchPlaceholder = searchLabel,
  onQueryChange,
  searchDisabled,
}: ReviewHeaderProps) {
  return (
    <header className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-center gap-2.5">
          <h1 className="text-title-page text-primary">{title}</h1>
          {total !== null && (
            <span className="rounded-full bg-brand-subtle px-2 py-0.5 text-small-strong text-brand">
              {total}
            </span>
          )}
        </div>
        <p className="truncate text-body-large text-placeholder">{description}</p>
      </div>
      <SearchField
        aria-label={searchLabel}
        placeholder={searchPlaceholder}
        value={query}
        disabled={searchDisabled}
        onChange={(event) => onQueryChange(event.target.value)}
      />
    </header>
  )
}
