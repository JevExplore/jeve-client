import { useState, type FormEvent } from 'react'

import { Button, Icon, SelectField, TextField } from '@/common/components'
import { useEscapeKey } from '@/common/hooks/useEscapeKey'
import { subjectParticle } from '@/common/utils/korean'

import { MASTER_TYPE_LABEL, type MasterEntry, type MasterType, type NewMasterEntry } from '../types'

interface MasterAddPanelProps {
  type: MasterType
  /** 새로 붙을 코드 (예: S0151) */
  code: string
  /** 지금 목록 개수 */
  count: number
  categories: string[]
  /** 별칭 사전이 있는 종류면 첫 별칭 칸을 보여줌 */
  withAlias: boolean
  findSameName: (name: string) => MasterEntry | null
  onAdd: (entry: NewMasterEntry) => void
  onClose: () => void
}

/** Figma Master Side Panel (116:2449) — 새 항목 추가. 코드는 자동, 추가한 뒤에는 고칠 수 없음 */
export default function MasterAddPanel({
  type,
  code,
  count,
  categories,
  withAlias,
  findSameName,
  onAdd,
  onClose,
}: MasterAddPanelProps) {
  const label = MASTER_TYPE_LABEL[type]
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [firstAlias, setFirstAlias] = useState('')

  const same = name.trim() ? findSameName(name) : null
  const needsCategory = categories.length > 0
  const canAdd = name.trim() !== '' && !same && (!needsCategory || category !== '')

  useEscapeKey(true, onClose)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!canAdd) return
    onAdd({ name, category, firstAlias: firstAlias.trim() || undefined })
  }

  return (
    <form noValidate onSubmit={submit} className="flex h-full flex-col">
      <header className="flex flex-col gap-1 px-6 pt-6 pb-4">
        <div className="flex items-center gap-2">
          <h2 className="truncate text-title-panel text-primary">새 {label} 추가</h2>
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
          {label} 목록 {count.toLocaleString('ko-KR')}개 다음 번호로 등록돼요.
        </p>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto px-6 pb-6">
        <section className="flex flex-col gap-2">
          <h3 className="text-label-nav text-primary">코드</h3>
          <p className="flex h-11 items-center gap-2.5 rounded-md border border-subtle bg-page px-3.5">
            <Icon name="lock" size={16} className="text-icon-default" />
            <span className="text-label-nav text-secondary">{code} (자동)</span>
          </p>
        </section>

        <TextField
          label="이름"
          leadingIcon="pencil"
          placeholder={`${label} 이름을 입력하세요`}
          value={name}
          onChange={(event) => setName(event.target.value)}
          errorText={
            same ? `이미 ${same.code} ${same.name}${subjectParticle(same.name)} 있어요.` : undefined
          }
        />

        {needsCategory && (
          <SelectField
            label="분류"
            leadingIcon="sliders"
            placeholder={`${categories.length}개 분류 중 선택`}
            options={categories}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          />
        )}

        {withAlias && (
          <TextField
            label="첫 별칭 (선택)"
            leadingIcon="plus"
            placeholder="같은 뜻의 다른 표기"
            value={firstAlias}
            onChange={(event) => setFirstAlias(event.target.value)}
          />
        )}

        <p className="flex gap-2 rounded-control bg-page px-3 py-2.5 text-small text-secondary">
          <Icon name="alert-circle" size={16} className="mt-0.5 shrink-0 text-icon-default" />
          추가한 항목은 정규화와 GraphDB에 같은 코드로 배포돼서, 나중에 고치거나 지울 수 없어요.
          이름과 분류를 한 번 더 확인해 주세요.
        </p>
      </div>

      <footer className="flex gap-2.5 border-t border-subtle px-6 pt-4 pb-5">
        <Button variant="secondary" className="flex-1" onClick={onClose}>
          취소
        </Button>
        <Button type="submit" className="h-12 flex-1" disabled={!canAdd}>
          추가하기
        </Button>
      </footer>
    </form>
  )
}
