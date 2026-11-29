import { Button, Icon, SearchField } from '@/common/components'

interface MasterHeaderProps {
  query: string
  onQueryChange: (query: string) => void
  /** 없으면 '새 항목' 버튼을 막음 (서버에 추가 API가 아직 없음) */
  onAdd?: () => void
}

/** 마스터 데이터 제목 · 추가만 가능 · 새 항목 · 검색 */
export default function MasterHeader({ query, onQueryChange, onAdd }: MasterHeaderProps) {
  return (
    <header className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-center gap-2">
          <h1 className="text-title-page text-primary">마스터 데이터</h1>
          <span className="flex items-center gap-1 rounded-full bg-subtle py-0.75 pr-2.5 pl-2 text-small-medium text-secondary">
            <Icon name="lock" size={14} />
            {/* 추가 API가 없어서 지금은 보기만 됨. 생기면 Figma 문구(추가만 가능)로 */}
            {onAdd ? '추가만 가능' : '읽기 전용'}
          </span>
        </div>
        <p className="truncate text-body-large text-secondary">회사가 공식으로 쓰는 코드 목록</p>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <Button
          size="pill"
          onClick={onAdd}
          disabled={!onAdd}
          title={onAdd ? undefined : '추가 기능은 준비 중이에요'}
        >
          <Icon name="plus" size={16} />
          {onAdd ? '새 항목' : '새 항목 (준비 중)'}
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
