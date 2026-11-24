import { Button, Icon, SearchField } from '@/common/components'

interface DictionaryHeaderProps {
  version: string
  query: string
  onQueryChange: (query: string) => void
  onAdd: () => void
}

/** 별칭 사전 제목 · 사전 버전 · 별칭 추가 · 검색 */
export default function DictionaryHeader({
  version,
  query,
  onQueryChange,
  onAdd,
}: DictionaryHeaderProps) {
  return (
    <header className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-center gap-2">
          <h1 className="text-title-page text-primary">별칭 사전</h1>
          <span className="rounded-full bg-subtle py-0.75 pr-2.5 pl-2 text-small-medium text-secondary">
            dictionary {version}
          </span>
        </div>
        <p className="truncate text-body-large text-secondary">
          제각각 적힌 표기를 표준 코드 하나로 확정하는 목록
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <Button size="pill" onClick={onAdd}>
          <Icon name="plus" size={16} />
          별칭 추가
        </Button>
        <SearchField
          aria-label="코드 · 이름 · 표기 검색"
          placeholder="코드 · 이름 · 표기"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </div>
    </header>
  )
}
