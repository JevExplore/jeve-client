import { useId, useState } from 'react'

import { Button, Dialog, Icon, SearchField } from '@/common/components'
import { useDebouncedValue } from '@/common/hooks/useDebouncedValue'
import { cn } from '@/common/utils/cn'
import {
  MASTER_TYPE_LABEL,
  MasterAddPanel,
  useCreatingMaster,
  useMasterList,
  type CreateMasterResult,
} from '@/features/master'

/** 한 번에 받는 줄 수. 더 있으면 검색어로 좁히게 안내 */
const PAGE_SIZE = 50

/** 검색어를 이만큼(ms) 안 치면 서버에 물음 (마스터 데이터 화면과 같음) */
const QUERY_DEBOUNCE_MS = 300

/** 검토 카드에서 고르는 마스터 종류 (고객사·프로젝트 카드는 프로젝트, 입사 전 고객사 카드는 고객사, 역할·기술은 조각마다) */
export type PickerMasterType = 'project' | 'client' | 'tech' | 'role'

/** 세 번째 열 — 마스터 목록 category가 종류마다 다름 */
const CATEGORY_LABEL: Record<PickerMasterType, string> = {
  project: '고객사 · 기간',
  client: '도메인',
  tech: '분류',
  role: '그룹',
}

export interface PickedMaster {
  code: string
  name: string
  /** 프로젝트는 고객사 · 계약 기간, 기술은 분류, 역할은 그룹 (후보 칸에 같이 보여서 맞게 골랐는지 확인) */
  category: string
}

interface MasterPickerDialogProps {
  open: boolean
  masterType: PickerMasterType
  /** 원천 표기 (프로젝트명 또는 역할·기술 조각) */
  source: string
  /** 제목 아래 회색 설명 (인물 · 고객사 · 기간 등) */
  context: string
  onClose: () => void
  /** 목록에서 고른 기존 마스터를 선택 */
  onPick: (master: PickedMaster) => void
  /** 여기서 새 마스터를 만들었을 때 (저장 중 창이 닫혀도 호출됨) */
  onCreated: (result: CreateMasterResult) => void
  /** 저장 중 창이 닫힌 뒤 등록 여부를 알 수 없는 오류가 났을 때 */
  onCreateError?: (error: unknown) => void
  /** 마스터에도 없음 */
  onRequestChanges: () => void
  /** 마스터에도 없음 버튼 글자 (프로젝트는 바로 보냄, 조각은 그 조각만 '목록에 없음'으로) */
  requestLabel: string
}

/** Figma User2 / 검토 대기 – 목록에 없음 · B 모달로 고르기 (479:6378) — 마스터 전체에서 하나를 고름 */
export default function MasterPickerDialog({ open, ...bodyProps }: MasterPickerDialogProps) {
  const titleId = useId()
  // 새 마스터를 저장하는 동안은 Esc · 바깥 눌러도 닫지 않음 (닫으면 만든 항목이 골라지지 않음)
  const saving = useCreatingMaster()

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!saving) bodyProps.onClose()
      }}
      aria-labelledby={titleId}
      className="w-170"
      bodyClassName="flex max-h-[calc(100dvh-4rem)] flex-col gap-5 p-7"
    >
      {/* 열 때마다 검색어 · 고른 줄을 새로 시작하고, 닫혀 있는 동안은 조회하지 않음 */}
      {open && <PickerBody titleId={titleId} {...bodyProps} />}
    </Dialog>
  )
}

function PickerBody({
  titleId,
  masterType,
  source,
  context,
  onClose,
  onPick,
  onCreated,
  onCreateError,
  onRequestChanges,
  requestLabel,
}: Omit<MasterPickerDialogProps, 'open'> & { titleId: string }) {
  const label = MASTER_TYPE_LABEL[masterType]
  // 마스터에 없으면 여기서 새로 만들고 바로 그 항목으로 고름
  const [creating, setCreating] = useState(false)
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebouncedValue(query.trim(), QUERY_DEBOUNCE_MS)
  const [selected, setSelected] = useState<PickedMaster | null>(null)

  const list = useMasterList({
    type: masterType,
    query: debouncedQuery,
    page: 0,
    size: PAGE_SIZE,
  })
  const entries = list.data?.entries ?? []
  // 검색어를 바꿔 고른 줄이 안 보이면 고르지 않은 것으로 봄 (안 보이는 항목으로 승인되지 않게)
  // 지금 검색어의 응답이 와야 고를 수 있음. 검색어를 치는 0.3초 · 새 응답을 받는 동안 남아 있는 이전 결과로 확정되지 않게
  const resultsAreCurrent = query.trim() === debouncedQuery && !list.isPlaceholderData
  const pickable =
    resultsAreCurrent && selected && entries.some((e) => e.code === selected.code) ? selected : null

  let message: string | null = null
  if (list.isPending) message = `마스터 ${label} 목록을 불러오는 중이에요.`
  else if (list.isError && !list.data) message = `마스터 ${label} 목록을 불러오지 못했어요.`
  else if (list.data === null) message = '마스터 데이터에 접근할 수 없어요.'
  else if (entries.length === 0) message = '맞는 항목이 없어요.'

  if (creating && masterType !== 'role') {
    return (
      // 추가 칸은 자기 여백이 있어서 대화 상자 여백을 지움
      <div className="-m-7 flex min-h-0 flex-col">
        <MasterAddPanel
          type={masterType}
          titleId={titleId}
          initialName={source}
          closeOnEscape={false}
          onCreated={onCreated}
          onCreateError={onCreateError}
          onClose={() => setCreating(false)}
          // 이미 있으면 목록으로 돌아가 그 코드로 찾아 줌 (줄을 눌러 확인하고 고름)
          onPickExisting={(conflict) => {
            setCreating(false)
            setQuery(conflict.code)
          }}
        />
      </div>
    )
  }

  return (
    <>
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={titleId} className="text-title-panel text-primary">
            마스터에서 {label} 고르기
          </h2>
          <p className="truncate text-small text-secondary">
            원천 표기 &apos;{source}&apos; · {context}
          </p>
        </div>
        <button
          type="button"
          aria-label="닫기"
          onClick={onClose}
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-icon-default transition-colors hover:bg-subtle hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus"
        >
          <Icon name="x" />
        </button>
      </header>

      <SearchField
        aria-label="코드 · 이름 검색"
        placeholder="코드 · 이름 검색"
        // 서버 검색어 제한(100자)
        maxLength={100}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        data-autofocus
        className="w-full"
      />

      <div className="flex min-h-0 flex-col overflow-hidden rounded-control border border-subtle">
        <div
          aria-hidden
          className="flex gap-4 bg-page px-4 py-2.25 text-small-medium text-placeholder"
        >
          <span className="w-20 shrink-0">코드</span>
          <span className="min-w-0 flex-1">이름</span>
          <span className="w-60 shrink-0">{CATEGORY_LABEL[masterType]}</span>
        </div>

        {message ? (
          <p
            role="status"
            className="flex flex-col items-center gap-3 py-12 text-center text-body text-placeholder"
          >
            {message}
            {list.isError && !list.data && (
              <Button variant="secondary" size="small" onClick={() => void list.refetch()}>
                다시 불러오기
              </Button>
            )}
          </p>
        ) : (
          <ul
            aria-label={`마스터 ${label}`}
            className={cn(
              'max-h-80 min-h-0 overflow-y-auto transition-opacity',
              // 검색어를 바꿔 새로 받는 동안 앞 결과를 흐리게
              list.isPlaceholderData && 'opacity-60',
            )}
          >
            {entries.map((entry) => {
              const checked = selected?.code === entry.code
              return (
                <li key={entry.code} className="border-b border-subtle last:border-b-0">
                  <button
                    type="button"
                    aria-pressed={checked}
                    onClick={() =>
                      setSelected({ code: entry.code, name: entry.name, category: entry.category })
                    }
                    className={cn(
                      'flex w-full items-center gap-4 px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus',
                      checked ? 'bg-brand-subtle' : 'hover:bg-surface-hover',
                    )}
                  >
                    <span className="w-20 shrink-0 truncate text-body-strong text-secondary">
                      {entry.code}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-body-strong text-primary">
                      {entry.name}
                    </span>
                    <span className="w-60 shrink-0 truncate text-small text-secondary">
                      {entry.category || '–'}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {list.data && list.data.total > entries.length && (
        <p className="-mt-2 text-small text-placeholder">
          {list.data.total}건 중 {entries.length}건만 보여요. 검색어로 좁혀 주세요.
        </p>
      )}

      <footer className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onRequestChanges}
          className="mr-auto rounded-xs text-small-strong text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {requestLabel}
        </button>
        {masterType !== 'role' && (
          <Button
            variant="secondary"
            disabled={list.data === null}
            onClick={() => setCreating(true)}
          >
            <Icon name="plus" size={16} />새 {label} 만들기
          </Button>
        )}
        <Button variant="secondary" className="w-28" onClick={onClose}>
          취소
        </Button>
        <Button disabled={!pickable} onClick={() => pickable && onPick(pickable)}>
          이 항목으로 고르기
        </Button>
      </footer>
    </>
  )
}
