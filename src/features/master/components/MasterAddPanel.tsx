import { useState, type FormEvent } from 'react'

import type { CreatableMasterType, MasterConflict, MasterCreated } from '@/api/masters'
import { getMasterConflict } from '@/api/masters'
import { getApiErrorMessage } from '@/api/response'
import { Button, Icon, SelectField, TextField } from '@/common/components'
import { useEscapeKey } from '@/common/hooks/useEscapeKey'
import { useAuthStore } from '@/common/stores/auth-store'
import { subjectParticle } from '@/common/utils/korean'

import { useCreateMaster } from '../hooks/useCreateMaster'
import { useMasterList } from '../hooks/useMasterList'
import { HAS_ALIASES, MASTER_TYPE_LABEL } from '../types'

/** 고르기 칸 목록을 한 번에 받는 줄 수 (서버 최대. 고객사 60 · 기술 150 · 역할 20 · 도메인 10) */
const OPTION_PAGE_SIZE = 200

/** 역할 그룹 목록을 못 받았을 때 (서버 설명의 지금 값) */
const ROLE_GROUPS = ['관리', '설계', '실무', '자문', '품질']

interface MasterAddPanelProps {
  type: CreatableMasterType
  /** 처음 이름 칸 (검토에서 열면 원천 표기) */
  initialName?: string
  onCreated: (created: MasterCreated, aliasError: string | null) => void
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
  initialName = '',
  onCreated,
  onClose,
  closeOnEscape = true,
  onPickExisting,
  active = true,
}: MasterAddPanelProps) {
  const label = MASTER_TYPE_LABEL[type]
  const create = useCreateMaster()

  const [name, setName] = useState(initialName)
  const [displayName, setDisplayName] = useState(initialName)
  const [abbr, setAbbr] = useState('')
  const [domainId, setDomainId] = useState('')
  const [clientId, setClientId] = useState('')
  const [contractStart, setContractStart] = useState('')
  const [contractEnd, setContractEnd] = useState('')
  const [category, setCategory] = useState('')
  const [roleGroup, setRoleGroup] = useState('')
  const [fullName, setFullName] = useState('')
  const [koName, setKoName] = useState('')
  const [firstAlias, setFirstAlias] = useState('')

  // 고르기 칸 목록 — 종류에 필요한 것만 받음
  const listOf = (listType: 'client' | 'domain' | 'tech' | 'role', enabled: boolean) => ({
    params: { type: listType, query: '', page: 0, size: OPTION_PAGE_SIZE },
    options: { enabled },
  })
  const clientsQuery = listOf('client', active && type === 'project')
  const clients = useMasterList(clientsQuery.params, clientsQuery.options).data?.entries ?? []
  const domainsQuery = listOf('domain', active && (type === 'project' || type === 'client'))
  const domains = useMasterList(domainsQuery.params, domainsQuery.options).data?.entries ?? []
  const techQuery = listOf('tech', active && type === 'tech')
  const techs = useMasterList(techQuery.params, techQuery.options).data?.entries ?? []
  const roleQuery = listOf('role', active && type === 'role')
  const roles = useMasterList(roleQuery.params, roleQuery.options).data?.entries ?? []

  const techCategories = uniqueSorted(techs.map((entry) => entry.category))
  const roleGroups = uniqueSorted(roles.map((entry) => entry.category))

  // 저장 중에는 닫지 않음 (닫으면 만든 결과 안내 · 자동 선택을 놓침)
  const close = () => {
    if (!create.isPending) onClose()
  }
  useEscapeKey(closeOnEscape && !create.isPending, onClose)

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

  const periodInvalid = Boolean(contractStart && contractEnd && contractStart > contractEnd)
  const filled = (() => {
    if (!name.trim()) return false
    switch (type) {
      case 'project':
        return (
          Boolean(clientId && selectedDomainId && contractStart && contractEnd) && !periodInvalid
        )
      case 'client':
        return Boolean(displayName.trim() && domainId)
      case 'tech':
        return Boolean(category)
      case 'role':
        return Boolean(roleGroup)
    }
  })()

  const conflict = create.isError ? getMasterConflict(create.error) : null
  const errorText = create.isError
    ? conflict
      ? `이미 ${conflict.code} ${conflict.name}${subjectParticle(conflict.name)} 있어요${
          conflict.matchedBy === 'alias' ? ' (별칭 사전에 같은 표기가 있음)' : ''
        }.`
      : (getApiErrorMessage(create.error) ?? `${label} 추가에 실패했어요. 다시 시도해 주세요.`)
    : null

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!filled || create.isPending) return
    const optional = (value: string) => value.trim() || undefined
    create.mutate(
      {
        body: {
          type,
          name: name.trim(),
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
          ...(type === 'tech' && { category }),
          ...(type === 'role' && {
            roleGroup,
            fullName: optional(fullName),
            koName: optional(koName),
          }),
        },
        firstAlias: HAS_ALIASES.includes(type) ? optional(firstAlias) : undefined,
        sessionVersion: useAuthStore.getState().sessionVersion,
      },
      { onSuccess: ({ created, aliasError }) => onCreated(created, aliasError) },
    )
  }

  return (
    <form noValidate onSubmit={submit} className="flex h-full min-h-0 flex-col">
      <header className="flex flex-col gap-1 px-6 pt-6 pb-4">
        <div className="flex items-center gap-2">
          <h2 className="truncate text-title-panel text-primary">새 {label} 추가</h2>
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

      <div className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto px-6 pb-6">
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
          maxLength={300}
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

        {type === 'project' && (
          <SelectField
            label="고객사"
            leadingIcon="sliders"
            placeholder={`${clients.length}곳 중 선택`}
            options={clients.map((entry) => ({
              value: entry.code,
              label: `${entry.name} (${entry.code})`,
            }))}
            value={clientId}
            onChange={(event) => pickClient(event.target.value)}
          />
        )}

        {(type === 'project' || type === 'client') && (
          <SelectField
            label="도메인"
            leadingIcon="sliders"
            placeholder={`${domains.length}개 도메인 중 선택`}
            options={domains.map((entry) => ({ value: entry.code, label: entry.name }))}
            value={selectedDomainId}
            onChange={(event) => setDomainId(event.target.value)}
          />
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
          <SelectField
            label="분류"
            leadingIcon="sliders"
            placeholder={`${techCategories.length}개 분류 중 선택`}
            options={techCategories}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          />
        )}

        {type === 'role' && (
          <>
            <SelectField
              label="그룹"
              leadingIcon="sliders"
              placeholder="그룹 선택"
              options={roleGroups.length > 0 ? roleGroups : ROLE_GROUPS}
              value={roleGroup}
              onChange={(event) => setRoleGroup(event.target.value)}
            />
            <TextField
              label="전체 이름 (선택)"
              leadingIcon="pencil"
              placeholder="예: Project Manager"
              maxLength={100}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />
            <TextField
              label="한글 이름 (선택)"
              leadingIcon="pencil"
              placeholder="예: 프로젝트관리자"
              maxLength={100}
              value={koName}
              onChange={(event) => setKoName(event.target.value)}
            />
          </>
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
      </div>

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
