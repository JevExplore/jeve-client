import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'

import type { ReviewDecision } from '@/api/reviews'
import { Badge, Button, Checkbox, Icon } from '@/common/components'
import { isFromTextInput } from '@/common/hooks/useEscapeKey'
import { REVIEW_TYPE_LABEL } from '@/common/types/review'
import type { CreateMasterResult } from '@/features/master'

import { toDecision, withPicked } from '../../adapter'
import type { PieceChoice, ReviewItem } from '../../types'
import { isPieceMode, versionKey } from '../../utils'
import CandidateCards from './CandidateCards'
import MasterPickerDialog, { type PickedMaster } from './MasterPickerDialog'
import PieceResolver from './PieceResolver'
import RawInfo from './RawInfo'

interface ReviewDetailPanelProps {
  item: ReviewItem
  /** 닫히는 중에는 단축키를 받지 않음 */
  active: boolean
  /** 앞 카드를 보낸 뒤에 누른 숫자 키가 버려졌는지. 그러면 이 카드에서 후보를 고를 때까지 승인 키를 안 받음 */
  missedPickRef: RefObject<boolean>
  onClose: () => void
  /** 승인 · 제출 · 수정 요청 */
  onResolve: (decision: ReviewDecision) => void
  /** 마스터 고르기 안에서 새 마스터를 만들었을 때 (저장 중 카드가 사라져도 호출됨) */
  onMasterSaved?: (result: CreateMasterResult) => void
  /** 저장 중 카드가 사라진 뒤 등록 여부를 알 수 없는 오류가 났을 때 */
  onMasterSaveUnknown?: () => void
  /** 보내는 중이면 버튼을 막음 */
  submitting?: boolean
  /** 실패 안내 (버튼 위에 보임) */
  errorMessage?: string
  /** ↑ ↓ 다음 항목 */
  onMove: (step: 1 | -1) => void
}

const SOURCE_WORD = { project: '표기', role: '역할', tech: '기술' } as const

/** 카드가 열린 뒤 이 시간 안에 누른 승인 · 제출 키는 무시. 앞 카드에 연달아 누른 키가 아직 안 본 카드를 처리하지 않게 */
export const SUBMIT_KEY_DELAY_MS = 500

/** A 승인. macOS에서 한글 입력 상태면 key가 'ㅁ'으로 옴 */
const isApproveKey = ({ key }: KeyboardEvent) => key.toLowerCase() === 'a' || key === 'ㅁ'

const aliasKey = (text: string) => text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()

/** 조각마다 처음엔 가장 확신도 높은 후보를 골라 둠 */
function initialChoices(item: ReviewItem) {
  return Object.fromEntries(
    item.pieces.flatMap((piece, index) => {
      const top = piece.candidates?.[0]
      return top ? [[index, top.code ?? top.label]] : []
    }),
  ) as Record<number, PieceChoice>
}

const PICKER_TYPE = { project: 'project', role: 'role', tech: 'tech' } as const

/** Figma Detail Panel (232:3580 · 112:1369 · 112:1777) — 검토 패널 내용 (위치 · 열고 닫기는 ReviewDetailDrawer) */
export default function ReviewDetailPanel({
  item,
  active,
  missedPickRef,
  onClose,
  onResolve,
  onMasterSaved,
  onMasterSaveUnknown,
  onMove,
  submitting = false,
  errorMessage,
}: ReviewDetailPanelProps) {
  const groupId = useId()
  const [choices, setChoices] = useState(() => initialChoices(item))
  const [addAlias, setAddAlias] = useState(true)
  // '목록에 없음'에서 마스터 전체를 찾아 고른 항목 (조각 번호별. 프로젝트 카드는 0번 하나)
  const [picked, setPicked] = useState<Record<number, PickedMaster>>({})
  /** 마스터 고르기를 연 조각 번호 */
  const [pickerIndex, setPickerIndex] = useState<number | null>(null)
  if (!active && pickerIndex !== null) setPickerIndex(null)
  /** 고르기 창에서 새 마스터를 만들었는데 첫 별칭을 못 넣었을 때 안내 (창이 닫혀도 남게) */
  const [pickNotices, setPickNotices] = useState<Record<string, string>>({})
  /** 고르기 창에서 마스터와 함께 등록 성공이 확인된 첫 별칭 (코드별, 승인 시 중복 등록 방지) */
  const [savedFirstAliases, setSavedFirstAliases] = useState<Record<string, string>>({})
  const shownItem = withPicked(item, picked)

  // 숫자 키로 고르는 후보. 화면에 보이는 순서대로, 조각이 여럿이면 이어서 1번부터
  const numbered = shownItem.pieces.flatMap((piece, index) =>
    piece.confirmed
      ? []
      : (piece.candidates ?? []).map((c) => ({ index, value: c.code ?? c.label })),
  )
  const firstNumbers = item.pieces.map(
    (_, index) => numbered.filter((option) => option.index < index).length + 1,
  )

  // 비동기 마스터 생성이 끝났을 때 원래 카드와 조각의 고르기 창이 여전히 열려 있는지 확인
  const liveRef = useRef({ active, pickerIndex, mounted: true })
  useLayoutEffect(() => {
    liveRef.current = { active, pickerIndex, mounted: true }
  }, [active, pickerIndex])
  useLayoutEffect(
    () => () => {
      liveRef.current.mounted = false
    },
    [],
  )

  const pieceMode = isPieceMode(item)
  // 조각이 여럿이면(여러 행으로 저장) 한 번에 제출, 하나면 승인 — Figma 역할 · 기술 패널과 같음
  const batch = item.pieces.length > 1
  // 목록에 없음이 있거나 고를 후보가 없으면 승인 대신 작성자에게 수정 요청
  const requestsChanges = toDecision(shownItem, choices, false).action === 'changes_requested'
  const submitLabel = requestsChanges ? '수정 요청' : batch ? '한 번에 제출' : '승인'

  // 사전에 별칭으로 넣을 수 있는 경우: 조각 하나에 마스터 후보를 골랐을 때
  const onlyIndex = item.pieces.length === 1 ? 0 : -1
  const chosenCandidate = shownItem.pieces[onlyIndex]?.candidates?.find(
    (c) => (c.code ?? c.label) === choices[onlyIndex],
  )
  const onlyPieceText = item.pieces[onlyIndex]?.text ?? ''
  // 프로젝트명은 사전에 넣지 않음 (정규화 서버 규칙). 역할 · 기술만. 빈 표기도 안 넣음
  const aliasTarget =
    item.type === 'project' || !onlyPieceText.trim() ? undefined : chosenCandidate?.code
  // 마스터 생성에서 방금 같은 표기를 첫 별칭으로 저장했으면 승인에서 다시 등록 요청하지 않음
  const savedFirstAlias = aliasTarget ? savedFirstAliases[aliasTarget] : undefined
  const canRegisterAlias =
    Boolean(aliasTarget) &&
    (!savedFirstAlias || aliasKey(savedFirstAlias) !== aliasKey(onlyPieceText))

  /** 이 카드를 한 번이라도 보냈는지 (실패해서 다시 고르는 중일 수도 있음) */
  const sentRef = useRef(false)
  const [askPick, setAskPick] = useState(false)
  /** 이 카드에서 후보를 고름 */
  const markPicked = () => {
    if (sentRef.current) return
    missedPickRef.current = false
    setAskPick(false)
  }

  const submit = () => {
    if (submitting) return
    sentRef.current = true
    missedPickRef.current = false
    onResolve(toDecision(shownItem, choices, addAlias && canRegisterAlias))
  }

  const panelRef = useRef<HTMLDivElement>(null)
  // 패널은 카드마다 새로 만들어짐 (ReviewDetailDrawer의 key)
  const openedAtRef = useRef(0)
  useLayoutEffect(() => {
    openedAtRef.current = performance.now()
  }, [])
  /**
   * 마스터 고르기를 닫은 뒤 고른 칸으로 포커스. 모달을 열었던 '목록에 없음' · '다시 고르기'가 고른 칸으로 바뀌어 사라지면
   * 포커스가 body로 빠져 A 승인 등 단축키가 안 먹음 (다시 그린 뒤에 찾도록 다음 프레임에)
   */
  const focusChoice = (index: number, value: string) =>
    requestAnimationFrame(() => {
      const name = pieceMode ? `${groupId}-${index}` : groupId
      panelRef.current
        ?.querySelector<HTMLInputElement>(
          `input[name="${CSS.escape(name)}"][value="${CSS.escape(value)}"]`,
        )
        ?.focus()
    })

  /** 숫자 키로 고른 칸이 스크롤 밖이면 보이게. 라디오에 있던 포커스는 고른 칸으로 옮김 (화살표가 거기서 이어지게) */
  const revealChoice = (index: number, value: string, moveFocus: boolean) => {
    const name = pieceMode ? `${groupId}-${index}` : groupId
    const input = panelRef.current?.querySelector<HTMLInputElement>(
      `input[name="${CSS.escape(name)}"][value="${CSS.escape(value)}"]`,
    )
    input?.closest('label')?.scrollIntoView({ block: 'nearest' })
    if (moveFocus) input?.focus({ preventScroll: true })
  }

  /** 그 조각에서 마스터에서 고른 항목을 지움 */
  const dropPicked = (index: number) =>
    setPicked((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([key]) => Number(key) !== index)),
    )

  const applyPickedMaster = (
    index: number,
    master: PickedMaster,
    aliasError?: string | null,
    firstAlias?: string | null,
  ) => {
    setPickerIndex(null)
    if (aliasError) setPickNotices((previous) => ({ ...previous, [master.code]: aliasError }))
    if (firstAlias) {
      setSavedFirstAliases((previous) => ({ ...previous, [master.code]: firstAlias }))
    }
    const isCandidate = item.pieces[index]?.candidates?.some((c) => c.code === master.code)
    if (isCandidate) dropPicked(index)
    else setPicked((prev) => ({ ...prev, [index]: master }))
    setChoices((prev) => ({ ...prev, [index]: master.code }))
    markPicked()
    focusChoice(index, master.code)
  }

  /** 마스터 고르기에서 기존 항목을 고름. Jev 후보에 이미 있는 코드면 그 후보를 고른 것으로 */
  const pickMaster = (master: PickedMaster) => {
    if (!active || pickerIndex === null) return
    applyPickedMaster(pickerIndex, master)
  }

  /**
   * 고르기 창 안에서 새 마스터를 만들었을 때.
   * 저장 중 카드가 사라지거나 다른 카드로 바뀌어도 목록 안내는 유지하고,
   * 자동 선택은 원래 카드와 조각의 고르기 창이 열려 있을 때만 반영함
   */
  const handleMasterCreated = (result: CreateMasterResult) => {
    onMasterSaved?.(result)
    const index = pickerIndex
    if (
      index === null ||
      !liveRef.current.mounted ||
      !liveRef.current.active ||
      liveRef.current.pickerIndex !== index
    ) {
      return
    }
    const { created, aliasError, savedFirstAlias: firstAlias } = result
    applyPickedMaster(
      index,
      { code: created.code, name: created.name, category: created.category },
      aliasError,
      firstAlias,
    )
  }

  /** 저장 중 카드가 사라져 폼이 내려간 뒤 등록 여부를 알 수 없는 오류가 났을 때만 목록 안내로 넘김 */
  const handleMasterCreateError = () => {
    const index = pickerIndex
    if (
      index === null ||
      !liveRef.current.mounted ||
      !liveRef.current.active ||
      liveRef.current.pickerIndex !== index
    ) {
      onMasterSaveUnknown?.()
    }
  }

  /**
   * 후보 · 해당 없음 · 목록에 없음을 고름. '마스터에서 고르기'는 라디오가 아니라 버튼이라 onRepick으로 창을 엶.
   * '목록에 없음 · 수정 요청'이 하나라도 있으면 제출 버튼이 수정 요청으로 바뀜 (카드 전체)
   */
  const choose = (index: number, value: PieceChoice) => {
    setChoices((prev) => ({ ...prev, [index]: value }))
    markPicked()
  }

  // 제출하면 저장될 이름들 (역할 · 기술). 실제로 보낼 itemIds 기준 (같은 코드를 두 조각에서 고르면 한 번)
  const namesById = new Map<string, string>()
  for (const piece of shownItem.pieces) {
    // 서버 이름 그대로 (`Java (Spring)`처럼 괄호가 들어간 이름을 자르지 않게)
    if (piece.itemId && piece.confirmed) namesById.set(piece.itemId, piece.text)
    for (const candidate of piece.candidates ?? []) {
      if (candidate.code) namesById.set(candidate.code, candidate.label)
    }
  }
  const savedNames = (toDecision(shownItem, choices, false).itemIds ?? []).map(
    (id) => namesById.get(id) ?? id,
  )

  /**
   * 제출 · 후보 고르기는 카드를 보고 있다는 게 분명할 때만: 상세 패널이나 표 행에 포커스. 탭·필터·검색·페이지 버튼에서는 안 받음
   * 행 포커스는 그 행이 지금 열린 카드일 때만 (Tab으로 다른 행에 가서 A를 누르면 열린 카드가 나가지 않게)
   */
  const isOnShownCard = (target: Element | null) =>
    target?.closest('[data-review-panel]') != null ||
    target?.closest('[data-row]')?.getAttribute('data-row') === versionKey(item)

  useEffect(() => {
    if (!active) return
    const onKey = (event: KeyboardEvent) => {
      // Cmd/Ctrl+A(전체 선택) 같은 조합키와 한글 조합 중 입력은 단축키로 보지 않음
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
      const target = event.target instanceof Element ? event.target : null
      // 글자 입력칸에서는 원래 동작을 그대로 둠. 후보 라디오 · 별칭 체크박스는 화살표(후보 이동) · 스페이스만 원래 동작으로 두고
      // A 승인 · Enter 제출 · Esc는 받음 (마우스로 후보를 누르거나 마스터에서 고른 뒤 바로 A로 승인할 수 있게)
      const choiceInput = target?.matches('input[type="radio"], input[type="checkbox"]') ?? false
      if (choiceInput ? event.key.startsWith('Arrow') || event.key === ' ' : isFromTextInput(event))
        return
      // 마스터 고르기 모달 안에서는 모달이 Esc · 화살표를 받음 (패널이 닫히거나 다음 항목으로 넘어가지 않게)
      if (target?.closest('dialog')) return
      const numberKey = /^[1-9]$/.test(event.key)
      // 보낸 뒤에 누른 숫자는 다음 카드를 고르려던 것일 수 있음. 이어서 누른 A가 다음 카드를 첫 후보로 승인하지 않게 표시
      // 처리한 행이 먼저 사라지면 다음 카드가 열릴 때까지 포커스가 잠깐 body에 있어서 그때 누른 것도 셈
      if (numberKey && sentRef.current && (target === document.body || isOnShownCard(target)))
        missedPickRef.current = true
      // 검토 화면(표·상세 패널) 안에 포커스가 있을 때만. 포커스가 없거나(body) 사이드바에 있을 때
      // A 한 번으로 승인(+별칭 등록)이 나가지 않게. 처리한 행이 사라지면 다음 행으로 포커스를 옮겨서 연속 검토는 됨
      if (!target?.closest('[data-review-shortcuts]')) return
      // 버튼에서 Enter는 그 버튼을 누르는 것
      if (event.key === 'Enter' && target?.closest('button, a')) return
      if (event.key === 'Escape') onClose()
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        onMove(event.key === 'ArrowDown' ? 1 : -1)
      } else if (numberKey) {
        if (!isOnShownCard(target)) return
        const option = numbered[Number(event.key) - 1]
        if (!option || submitting) return
        event.preventDefault()
        choose(option.index, option.value)
        revealChoice(option.index, option.value, target?.matches('input[type="radio"]') ?? false)
      } else if (batch ? event.key === 'Enter' : isApproveKey(event)) {
        if (!isOnShownCard(target)) return
        event.preventDefault()
        // 길게 눌러서 반복되는 입력은 무시. 승인 뒤 열린 다음 카드까지 처리되지 않게
        if (event.repeat || performance.now() - openedAtRef.current < SUBMIT_KEY_DELAY_MS) return
        if (missedPickRef.current && !sentRef.current && numbered.length > 0) {
          setAskPick(true)
          return
        }
        submit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    // 처리한 행이 사라지면 여기로 포커스를 옮김 (useReviewQueue). 버튼이 아니라서 Enter(여러 조각 제출)도 단축키로 받음
    <div
      ref={panelRef}
      data-review-panel
      tabIndex={-1}
      className="flex h-full flex-col outline-none"
    >
      <header className="flex flex-col gap-1 px-6 pt-6 pb-4">
        <div className="flex items-center gap-2">
          <h2 className="max-w-44.5 truncate text-title-panel text-primary">{item.rowCode}</h2>
          <Badge tone="danger">{REVIEW_TYPE_LABEL[item.type]}</Badge>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="ml-auto flex rounded-xs text-icon-default transition-colors hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus"
          >
            <Icon name="x" />
          </button>
        </div>
        <p className="truncate text-body text-secondary">
          {item.person} · 원천 {SOURCE_WORD[item.type]} &apos;{item.source}&apos;
        </p>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto px-6 pb-6">
        <RawInfo raw={item.raw} rawNote={item.rawNote} />

        {/* 보내는 동안 이 카드의 선택과 별칭은 잠금 (이미 보낸 값과 화면이 달라지지 않게). 다른 카드로 이동은 됨 */}
        <fieldset disabled={submitting} className="contents">
          {pieceMode ? (
            <PieceResolver
              name={groupId}
              pieces={item.pieces}
              choices={choices}
              onChoose={choose}
              firstNumbers={firstNumbers}
              pickFromMaster={item.pickFromMaster}
              picked={picked}
              onRepick={setPickerIndex}
            />
          ) : (
            <CandidateCards
              name={groupId}
              candidates={item.pieces[0]?.candidates ?? []}
              value={choices[0]}
              onChange={(value) => choose(0, value)}
              pickFromMaster={item.pickFromMaster}
              picked={picked[0]}
              onRepick={() => setPickerIndex(0)}
              subject={item.approvesClient ? '고객사' : '프로젝트'}
            />
          )}

          {canRegisterAlias && (
            <Checkbox checked={addAlias} onChange={(e) => setAddAlias(e.target.checked)}>
              <span className="text-small text-primary">
                &apos;{item.pieces[0]?.text}&apos;를 {aliasTarget} 별칭으로 사전에 추가
              </span>
            </Checkbox>
          )}
        </fieldset>

        {item.pickFromMaster && (
          <MasterPickerDialog
            open={active && pickerIndex !== null}
            masterType={item.approvesClient ? 'client' : PICKER_TYPE[item.type]}
            // 조각 표기 (입사 전 고객사 카드는 프로젝트명이 아니라 고객사 표기). 비었으면 카드 원문
            source={item.pieces[pickerIndex ?? 0]?.text || item.source}
            context={[item.person, item.context].filter(Boolean).join(' · ')}
            onClose={() => setPickerIndex(null)}
            onPick={pickMaster}
            onCreated={handleMasterCreated}
            onCreateError={handleMasterCreateError}
          />
        )}

        {!requestsChanges && pieceMode && item.pieces.length > 1 && savedNames.length > 0 && (
          <p className="flex gap-2.5 rounded-control bg-page px-3 py-2.5 text-small text-primary">
            <Icon name="alert-circle" size={18} className="shrink-0 text-icon-default" />
            <span>
              제출하면 {savedNames.join(', ')} {savedNames.length}개 {SOURCE_WORD[item.type]}이 각각
              한 행으로 저장돼요.
              {item.type === 'role' && ' 여러 역할을 이은 표기는 사전에 추가하지 않아요.'}
            </span>
          </p>
        )}
      </div>

      <footer className="flex flex-col items-center gap-2.5 border-t border-subtle px-6 pt-4 pb-5">
        {Object.entries(pickNotices).map(([code, notice]) => (
          <p key={code} role="status" className="w-full text-small text-secondary">
            {notice}
          </p>
        ))}
        {askPick && (
          <p role="status" className="w-full text-small text-secondary">
            저장하는 동안 누른 숫자는 반영되지 않았어요. 후보를 다시 골라 주세요.
          </p>
        )}
        {errorMessage && (
          <p role="alert" className="w-full text-small text-error">
            {errorMessage}
          </p>
        )}
        <div className="flex w-full gap-2.5">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            취소
          </Button>
          <Button className="h-12 flex-1" onClick={submit} disabled={submitting}>
            {submitting ? '보내는 중' : submitLabel}
          </Button>
        </div>
        <p className="text-caption text-placeholder">
          {numbered.length > 1 && `1–${Math.min(numbered.length, 9)} 후보 · `}
          {`${batch ? 'Enter' : 'A'} ${submitLabel}`} · Esc 취소 · ↑↓ 다음 항목
        </p>
      </footer>
    </div>
  )
}
