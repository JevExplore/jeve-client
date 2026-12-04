import { Button, Icon, SearchField } from '@/common/components'

interface MasterHeaderProps {
  query: string
  onQueryChange: (query: string) => void
  /** 없으면 '새 항목' 버튼을 안 보여 줌 (도메인 · 사업 묶음은 아직 추가 안 됨) */
  onAdd?: () => void
}

/** 마스터 데이터 제목 · 추가만 가능 · 새 항목 · 검색 */
export default function MasterHeader({ query, onQueryChange, onAdd }: MasterHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-2">
        <h1 className="text-title-page text-primary">마스터 데이터</h1>
        <span className="flex items-center gap-1 rounded-full bg-subtle py-0.75 pr-2.5 pl-2 text-small-medium text-secondary">
          <Icon name="lock" size={14} />
          {onAdd ? '추가만 가능' : '읽기 전용'}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        {onAdd && (
          <Button size="pill" onClick={onAdd}>
            <Icon name="plus" size={16} />새 항목
          </Button>
        )}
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
