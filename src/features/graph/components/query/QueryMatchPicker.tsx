import { SelectField } from '@/common/components'

interface QueryMatchPickerProps {
  /** 후속 질문 답에 든 사람 중 결과 인물 목록에 없는 사람 (예: 이성진 — React 보유) */
  matches: { id: string; label: string }[]
  selectedId: string | null
  onSelect: (id: string | null) => void
}

/**
 * 후속 질문 답에 든 사람 중 오른쪽 결과 인물 목록에 없는 사람(그래프 전체에서 찾기)을 키보드·화면 읽기 도구로 고르는 칸.
 * 그런 사람은 그래프 노드로만 보여서 키보드로는 고를 방법이 없음. 평소엔 안 보이고 Tab으로 들어오면 보임.
 * 목록에 있는 사람은 결과 인물 탭에서 고름
 */
export default function QueryMatchPicker({ matches, selectedId, onSelect }: QueryMatchPickerProps) {
  const selected = matches.find((match) => match.id === selectedId)

  return (
    // 포커스를 받으면 화면 아래 가운데에 떠서 보임 (흐름에 끼면 그래프가 밀려서 떠 있게)
    <div className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:bottom-6 focus-within:left-1/2 focus-within:z-30 focus-within:w-120 focus-within:max-w-[calc(100%-2rem)] focus-within:-translate-x-1/2 focus-within:rounded-lg focus-within:border focus-within:border-subtle focus-within:bg-surface focus-within:p-4 focus-within:shadow-popover">
      <SelectField
        label={`결과 인물 목록 밖 후속 질문 결과 ${matches.length}명`}
        placeholder="인물 선택"
        // 값은 인물 ID (보이는 문구가 같은 두 사람도 구분되게)
        options={matches.map((match) => ({ value: match.id, label: match.label }))}
        value={selected?.id ?? ''}
        onChange={(event) => onSelect(event.currentTarget.value || null)}
      />
    </div>
  )
}
