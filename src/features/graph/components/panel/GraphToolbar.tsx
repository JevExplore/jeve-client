import type { GraphLayout } from '@/common/stores/layout-store'
import { Segmented } from '@/common/components'
import { cn } from '@/common/utils/cn'

import { LAYOUT_OPTIONS } from '../../constants'
import type { QueryNotice } from '../../utils/explorer-status'
import ToggleChip from '../shared/ToggleChip'

interface GraphToolbarProps {
  mode: GraphLayout
  onModeChange: (mode: GraphLayout) => void
  /** 검색 근거(빨간 점선)만 보기 */
  pathOnly: boolean
  onPathOnlyChange: (on: boolean) => void
  /** 사람 노드 묶기 켜짐 여부 · 묶을 그룹이 있을 때만 토글 표시 */
  clustered?: boolean
  canCluster?: boolean
  onClusteredChange?: (on: boolean) => void
  /** 지금 보이는 노드를 처음부터 다시 배치 */
  onTidy: () => void
  /** 마지막 동작 (화면 읽기 도구에 알림) */
  status: string
  /** 후속 질문 답이 없거나 필터로 전부 가려졌을 때 화면에도 짧게 (질의 결과 패널이 없어서 모두 흐려지기만 하면 이유를 모름) */
  notice?: QueryNotice
  /** 필터로 가려진 답을 보이게 — 필터를 모두 켬 */
  onClearFilter: () => void
  className?: string
}

/** 그래프 왼쪽 아래 — 배치 방식 (자유 · 열) · 다시 정렬 · 근거만 보기. 처음으로는 입력창 오른쪽 (GraphResetButton) */
export default function GraphToolbar({
  mode,
  onModeChange,
  pathOnly,
  onPathOnlyChange,
  clustered = false,
  canCluster = false,
  onClusteredChange,
  onTidy,
  status,
  notice = null,
  onClearFilter,
  className,
}: GraphToolbarProps) {
  return (
    <div className={cn('relative flex items-center gap-2', className)}>
      <Segmented
        size="small"
        aria-label="그래프 배치"
        options={LAYOUT_OPTIONS}
        value={mode}
        onChange={onModeChange}
        className="w-30 shadow-floating"
      />
      {/* 정렬은 켜고 끄는 버튼이 아니라서 늘 꺼진 모양 */}
      <ToggleChip size="small" aria-pressed={undefined} onClick={onTidy}>
        정렬
      </ToggleChip>
      <ToggleChip size="small" selected={pathOnly} onClick={() => onPathOnlyChange(!pathOnly)}>
        근거만 보기
      </ToggleChip>
      {canCluster && onClusteredChange && (
        <ToggleChip size="small" selected={clustered} onClick={() => onClusteredChange(!clustered)}>
          묶어 보기
        </ToggleChip>
      )}
      <p role="status" className="sr-only">
        {status}
      </p>
      {/* 0건이거나 답이 전부 필터에 가려졌으면 화면에도 짧게. 질문을 넣은 긴 문장은 위 status로 화면 읽기 도구에만 (긴 질문이면 그래프를 크게 가려서).
          도구 모음 위에 띄움 — 옆에 두면 넓은 화면에서 같은 높이의 후속 질문 입력창 뒤에 가려짐 */}
      {notice && (
        <div className="absolute bottom-full left-0 mb-2 flex w-max items-center gap-2 rounded-lg bg-surface px-3 py-1.5 text-small text-secondary shadow-float">
          <p aria-hidden>
            {notice === 'empty'
              ? '후속 질문에 맞는 사람이 없어요'
              : '후속 질문 답이 모두 필터에 가려졌어요'}
          </p>
          {notice === 'filtered' && (
            <button
              type="button"
              onClick={onClearFilter}
              className="text-small-medium text-brand hover:underline focus-visible:outline-2 focus-visible:outline-focus"
            >
              필터 모두 켜기
            </button>
          )}
        </div>
      )}
    </div>
  )
}
