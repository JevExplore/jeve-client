import { useState, type FormEvent } from 'react'

import { useQuery, useQueryClient } from '@tanstack/react-query'

import { masterQueries } from '@/api/query-keys'
import type { CreatableMasterType, MasterConflict } from '@/api/masters'
import { getMasterConflict } from '@/api/masters'
import { getApiErrorMessage, isWriteOutcomeUnknown } from '@/api/response'
import { Button, Icon, SelectField, TextField } from '@/common/components'
import { useQuerySession } from '@/common/hooks/useQuerySession'
import { useEscapeKey } from '@/common/hooks/useEscapeKey'
import { useAuthStore } from '@/common/stores/auth-store'
import { subjectParticle } from '@/common/utils/korean'

import { useCreateMaster, type CreateMasterResult } from '../hooks/useCreateMaster'
import { HAS_ALIASES, MASTER_TYPE_LABEL } from '../types'

const NAME_LIMIT: Record<CreatableMasterType, number> = {
  client: 200,
  project: 300,
  tech: 100,
  program: 300,
}
const PROGRAM_TYPES = ['단계형', '일반', '연도별 운영', '연도별 용역', '대형']

interface MasterAddPanelProps {
  type: CreatableMasterType
  titleId?: string
  /** 처음 이름 칸 (검토에서 열면 원천 표기) */
  initialName?: string
  onCreated: (result: CreateMasterResult) => void
  /** 폼이 내려간 뒤 등록 여부를 알 수 없는 오류가 났을 때 알림용 */
  onCreateError?: (error: unknown) => void
  onClose: () => void
  /** Esc로 닫기. 대화 상자 안에서는 대화 상자가 Esc를 받아서 끔 */
  closeOnEscape?: boolean
  /** 같은 이름 · 별칭이 이미 있을 때 그 마스터를 바로 고르게 함 (검토 고르기 창) */
  onPickExisting?: (conflict: MasterConflict) => void
  /** 칸이 보이는지. 닫혀 있는 동안은 고르기 칸 목록을 받지 않음 (마스터 데이터 화면은 닫혀도 그려 둠) */
  active?: boolean
}

const uniqueSorted = (values: string[]) =>
  [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'))

/**
 * Figma Master Side Panel (116:2449) — 새 마스터 추가.
 * 코드는 서버가 종류별 다음 번호로 매기고, 추가한 뒤에는 고치거나 지울 수 없음
 */
export default function MasterAddPanel({
  type,
  titleId,
  initialName = '',
  onCreated,
  onCreateError,
  onClose,
  closeOnEscape = true,
  onPickExisting,
  active = true,
}: MasterAddPanelProps) {
  const label = MASTER_TYPE_LABEL[type]
  const create = useCreateMaster()
  const queryClient = useQueryClient()

  const [name, setName] = useState(initialName)
  const [displayName, setDisplayName] = useState(initialName)
  const [abbr, setAbbr] = useState('')
  const [domainId, setDomainId] = useState('')
  const [clientId, setClientId] = useState('')
  const [contractStart, setContractStart] = useState('')
  const [contractEnd, setContractEnd] = useState('')
  const [category, setCategory] = useState('')
  const [programType, setProgramType] = useState('')
  const [firstAlias, setFirstAlias] = useState('')

  const session = useQuerySession()
  const needsClient = type === 'program' || type === 'project'
  const needsDomain = type === 'project' || type === 'client'
  const clientList = useQuery({
    ...masterQueries.options(session, 'client'),
    enabled: active && needsClient,
  })
  const domainList = useQuery({
    ...masterQueries.options(session, 'domain'),
    enabled: active && needsDomain,
  })
  const techList = useQuery({
    ...masterQueries.options(session, 'tech'),
    enabled: active && type === 'tech',
  })
  const clients = clientList.data ?? []
  const domains = domainList.data ?? []
  const techs = techList.data ?? []

  const techCategories = uniqueSorted(techs.map((entry) => entry.category))

  // 저장 중에는 닫지 않음 (닫으면 만든 결과 안내 · 자동 선택을 놓침)
  const close = () => {
    if (!create.isPending) onClose()
  }
  useEscapeKey(active && closeOnEscape && !create.isPending, onClose)

  /**
   * 프로젝트: 따로 고르지 않았으면 고른 고객사의 도메인으로 채움 (마스터 목록의 고객사 category가 도메인 이름).
   * 도메인 목록이 고객사보다 늦게 와도 맞게 그릴 때마다 계산
   */
  const clientDomainName = clients.find((entry) => entry.code === clientId)?.category
  const clientDomainId = domains.find((entry) => entry.name === clientDomainName)?.code ?? ''
  const selectedDomainId = domainId || (type === 'project' ? clientDomainId : '')
  const pickClient = (code: string) => {
    setClientId(code)
    // 고객사를 바꾸면 그 고객사 도메인으로 다시 채움
    setDomainId('')
  }

  const normalizedName = name.trim().normalize('NFC')
  const nameLimit = NAME_LIMIT[type]
  const nameTooLong = [...normalizedName].length > nameLimit
  const periodInvalid = Boolean(contractStart && contractEnd && contractStart > contractEnd)
  const filled = (() => {
    if (!normalizedName || nameTooLong) return false
    if (needsClient && !clients.some((entry) => entry.code === clientId)) return false
    if (needsDomain && !domains.some((entry) => entry.code === selectedDomainId)) return false
    switch (type) {
      case 'project':
        return Boolean(contractStart && contractEnd) && !periodInvalid
      case 'client':
        return Boolean(displayName.trim())
      case 'tech':
        return techList.data?.length === 0
          ? Boolean(category.trim())
          : techCategories.includes(category)
      case 'program':
        return Boolean(programType)
    }
  })()

  const conflict = create.isError ? getMasterConflict(create.error) : null
  const errorText = create.isError
    ? conflict
      ? `이미 ${conflict.code} ${conflict.name}${subjectParticle(conflict.name)} 있어요${
          conflict.matchedBy === 'alias' ? ' (별칭 사전에 같은 표기가 있음)' : ''
        }.`
      : isWriteOutcomeUnknown(create.error)
        ? '등록 여부를 확인하지 못했어요. 다시 추가하기 전에 목록에서 이름을 확인해 주세요.'
        : (getApiErrorMessage(create.error) ?? `${label} 추가에 실패했어요. 다시 시도해 주세요.`)
    : null

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (
      !filled ||
      queryClient.isMutating({ mutationKey: masterQueries.create(session), exact: true })
    )
      return
    const optional = (value: string) => value.trim() || undefined
    create.mutate({
      body: {
        type,
        name: normalizedName,
        ...(type === 'client' && {
          displayName: displayName.trim(),
          abbr: optional(abbr),
          domainId,
        }),
        ...(type === 'project' && {
          clientId,
          domainId: selectedDomainId,
          contractStart,
          contractEnd,
        }),
        ...(type === 'tech' && { category: category.trim() }),
        ...(type === 'program' && { clientId, programType }),
      },
      firstAlias: HAS_ALIASES.includes(type) ? optional(firstAlias) : undefined,
      sessionVersion: useAuthStore.getState().sessionVersion,
      onSaved: onCreated,
      onSaveError: onCreateError,
    })
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      onChange={() => {
        if (create.isError) create.reset()
      }}
      className="flex h-full min-h-0 flex-col"
    >
      <header className="flex flex-col gap-1 px-6 pt-6 pb-4">
        <div className="flex items-center gap-2">
          <h2 id={titleId} className="truncate text-title-panel text-primary">
            새 {label} 추가
          </h2>
          <button
            type="button"
            aria-label="닫기"
            onClick={close}
            disabled={create.isPending}
            className="ml-auto flex rounded-xs text-icon-default transition-colors hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus"
          >
            <Icon name="x" />
          </button>
        </div>
        <p className="truncate text-body text-secondary">
          저장하면 {label} 목록 다음 번호로 등록돼요.
        </p>
      </header>

      <fieldset
        disabled={create.isPending}
        className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto px-6 pb-6"
      >
        <section className="flex flex-col gap-2">
          <h3 className="text-label-nav text-primary">코드</h3>
          <p className="flex h-11 items-center gap-2.5 rounded-md border border-subtle bg-page px-3.5">
            <Icon name="lock" size={16} className="text-icon-default" />
            <span className="text-label-nav text-secondary">저장할 때 자동으로 매겨져요</span>
          </p>
        </section>

        <TextField
          label={type === 'client' ? '정식 이름' : '이름'}
          leadingIcon="pencil"
          placeholder={type === 'client' ? '공시된 회사 이름' : `${label} 이름을 입력하세요`}
          errorText={nameTooLong ? `이름을 ${nameLimit}자 이내로 줄여 주세요.` : undefined}
          value={name}
          onChange={(event) => setName(event.target.value)}
          data-autofocus
        />

        {type === 'client' && (
          <>
            <TextField
              label="표시 이름"
              leadingIcon="pencil"
              placeholder="화면에 보일 이름"
              maxLength={200}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
            <TextField
              label="약어 (선택)"
              leadingIcon="pencil"
              placeholder="예: KBI"
              maxLength={30}
              value={abbr}
              onChange={(event) => setAbbr(event.target.value)}
            />
          </>
        )}

        {needsClient && (
          <>
            <SelectField
              label="고객사"
              leadingIcon="sliders"
              placeholder={clientList.isPending ? '불러오는 중…' : '고객사 선택'}
              disabled={!clients.length}
              options={clients.map((entry) => ({
                value: entry.code,
                label: `${entry.name} (${entry.code})`,
              }))}
              value={clientId}
              onChange={(event) => pickClient(event.target.value)}
            />
            <OptionListStatus label="고객사" list={clientList} />
          </>
        )}

        {needsDomain && (
          <>
            <SelectField
              label="도메인"
              leadingIcon="sliders"
              placeholder={domainList.isPending ? '불러오는 중…' : '도메인 선택'}
              disabled={!domains.length}
              options={domains.map((entry) => ({ value: entry.code, label: entry.name }))}
              value={selectedDomainId}
              onChange={(event) => setDomainId(event.target.value)}
            />
            <OptionListStatus label="도메인" list={domainList} />
          </>
        )}

        {type === 'project' && (
          <div className="flex gap-3">
            <TextField
              label="계약 시작일"
              type="date"
              value={contractStart}
              onChange={(event) => setContractStart(event.target.value)}
            />
            <TextField
              label="계약 종료일"
              type="date"
              value={contractEnd}
              min={contractStart || undefined}
              onChange={(event) => setContractEnd(event.target.value)}
              errorText={periodInvalid ? '시작일보다 뒤여야 해요.' : undefined}
            />
          </div>
        )}

        {type === 'tech' && (
          <>
            {techList.data?.length === 0 ? (
              <TextField
                label="분류"
                placeholder="첫 기술의 분류 입력"
                maxLength={100}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              />
            ) : (
              <SelectField
                label="분류"
                leadingIcon="sliders"
                placeholder={techList.isPending ? '불러오는 중…' : '분류 선택'}
                disabled={!techCategories.length}
                options={techCategories}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              />
            )}
            {(techList.isError || techList.data === null) && (
              <OptionListStatus label="분류" list={techList} />
            )}
          </>
        )}

        {type === 'program' && (
          <SelectField
            label="사업 묶음 유형"
            placeholder="유형 선택"
            options={PROGRAM_TYPES}
            value={programType}
            onChange={(event) => setProgramType(event.target.value)}
          />
        )}

        {HAS_ALIASES.includes(type) && (
          <TextField
            label="첫 별칭 (선택)"
            leadingIcon="plus"
            placeholder="같은 뜻의 다른 표기"
            maxLength={200}
            value={firstAlias}
            onChange={(event) => setFirstAlias(event.target.value)}
          />
        )}

        {errorText && (
          <div
            role="alert"
            className="flex flex-col items-start gap-2 rounded-control bg-brand-subtle px-3 py-2.5 text-small text-brand"
          >
            {errorText}
            {conflict && onPickExisting && conflict.type === type && (
              <Button variant="secondary" size="small" onClick={() => onPickExisting(conflict)}>
                {conflict.code} 고르기
              </Button>
            )}
          </div>
        )}

        <p className="flex gap-2 rounded-control bg-page px-3 py-2.5 text-small text-secondary">
          <Icon name="alert-circle" size={16} className="mt-0.5 shrink-0 text-icon-default" />
          추가한 항목은 정규화와 GraphDB에 같은 코드로 쓰여서, 나중에 고치거나 지울 수 없어요.
          이름과 칸을 한 번 더 확인해 주세요.
        </p>
      </fieldset>

      <footer className="flex gap-2.5 border-t border-subtle px-6 pt-4 pb-5">
        <Button variant="secondary" className="flex-1" onClick={close} disabled={create.isPending}>
          취소
        </Button>
        <Button type="submit" className="h-12 flex-1" disabled={!filled || create.isPending}>
          {create.isPending ? '추가하는 중…' : '추가하기'}
        </Button>
      </footer>
    </form>
  )
}

function OptionListStatus({
  label,
  list,
}: {
  label: string
  list: {
    data: unknown[] | null | undefined
    isError: boolean
    isFetching: boolean
    refetch: () => Promise<unknown>
  }
}) {
  if (list.data === null)
    return (
      <p role="alert" className="text-small text-error">
        {label} 목록을 볼 권한이 없어요.
      </p>
    )
  if (list.isError)
    return (
      <div role="alert" className="flex items-center justify-between gap-2 text-small text-error">
        {list.data?.length
          ? `최신 ${label} 목록을 불러오지 못했어요. 이전 목록을 표시하고 있어요.`
          : `${label} 목록을 불러오지 못했어요.`}
        <Button
          variant="secondary"
          size="small"
          disabled={list.isFetching}
          onClick={() => void list.refetch()}
        >
          다시 불러오기
        </Button>
      </div>
    )
  if (list.data?.length === 0)
    return <p className="text-small text-secondary">등록된 {label} 항목이 없어요.</p>
  return null
}
