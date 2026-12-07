import { useState } from 'react'

import { SidePanel } from '@/common/components'
import { useEscapeKey } from '@/common/hooks/useEscapeKey'

import type { DictionaryEditPanelState } from '../hooks/useDictionaryData'
import type { DictionaryEntry, DictionaryType, PendingAlias } from '../types'
import AliasCodePicker from './AliasCodePicker'
import AliasEditPanel from './AliasEditPanel'

interface DictionarySidePanelProps {
  panel: DictionaryEditPanelState
  tab: DictionaryType
  editing: DictionaryEntry | null
  pendingFor: (code: string) => PendingAlias[]
  findOwner: (type: DictionaryType, alias: string, exceptCode: string) => DictionaryEntry | null
  onPick: (candidate: Pick<DictionaryEntry, 'type' | 'code' | 'name' | 'category'>) => void
  onSave: (entry: DictionaryEntry, aliases: string[]) => void
  onClose: () => void
  pickingCode?: boolean
  pickError?: string | null
  saving?: boolean
  saveError?: string | null
}

/** 오른쪽 패널 — 별칭 편집 또는 별칭 추가(코드 고르기). 닫히는 동안 마지막 내용을 유지 */
export default function DictionarySidePanel({
  panel,
  tab,
  editing,
  pendingFor,
  findOwner,
  onPick,
  onSave,
  onClose,
  pickingCode = false,
  pickError = null,
  saving = false,
  saveError = null,
}: DictionarySidePanelProps) {
  const [shown, setShown] = useState({ panel, editing })
  if (panel && (panel !== shown.panel || editing !== shown.editing)) setShown({ panel, editing })

  const open = panel !== null

  useEscapeKey(open && !saving, onClose)

  return (
    <SidePanel open={open} aria-label="별칭 편집">
      {shown.panel?.mode === 'add' && (
        <AliasCodePicker
          type={tab}
          disabled={pickingCode}
          error={pickError}
          onPick={onPick}
          onClose={onClose}
        />
      )}
      {shown.panel?.mode === 'edit' && shown.editing && (
        <AliasEditPanel
          // 다른 코드를 열면 고치던 내용을 새로 시작
          key={`${open}:${shown.editing.type}:${shown.editing.code}`}
          entry={shown.editing}
          pending={pendingFor(shown.editing.code)}
          findOwner={findOwner}
          saving={saving}
          saveError={saveError}
          onSave={(aliases) => onSave(shown.editing!, aliases)}
          onClose={onClose}
        />
      )}
    </SidePanel>
  )
}
