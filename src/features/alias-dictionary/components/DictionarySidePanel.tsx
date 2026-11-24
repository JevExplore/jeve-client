import { useState } from 'react'

import { SidePanel } from '@/common/components'
import { useEscapeKey } from '@/common/hooks/useEscapeKey'

import type { DictionaryPanel } from '../hooks/useAliasDictionary'
import type { DictionaryEntry, DictionaryType, PendingAlias } from '../types'
import AliasCodePicker from './AliasCodePicker'
import AliasEditPanel from './AliasEditPanel'

interface DictionarySidePanelProps {
  panel: DictionaryPanel
  tab: DictionaryType
  editing: DictionaryEntry | null
  tabEntries: DictionaryEntry[]
  nextVersion: string
  pendingFor: (code: string) => PendingAlias[]
  findOwner: (type: DictionaryType, alias: string, exceptCode: string) => DictionaryEntry | null
  onPick: (code: string) => void
  onSave: (code: string, aliases: string[]) => void
  onClose: () => void
}

/** 오른쪽 패널 — 별칭 편집 또는 별칭 추가(코드 고르기). 닫히는 동안 마지막 내용을 유지 */
export default function DictionarySidePanel({
  panel,
  tab,
  editing,
  tabEntries,
  nextVersion,
  pendingFor,
  findOwner,
  onPick,
  onSave,
  onClose,
}: DictionarySidePanelProps) {
  const [shown, setShown] = useState({ panel, editing })
  if (panel && (panel !== shown.panel || editing !== shown.editing)) setShown({ panel, editing })

  const open = panel !== null

  useEscapeKey(open, onClose)

  return (
    <SidePanel open={open} aria-label="별칭 편집">
      {shown.panel?.mode === 'add' && (
        <AliasCodePicker type={tab} entries={tabEntries} onPick={onPick} onClose={onClose} />
      )}
      {shown.panel?.mode === 'edit' && shown.editing && (
        <AliasEditPanel
          // 다른 코드를 열면 고치던 내용을 새로 시작
          key={shown.editing.code}
          entry={shown.editing}
          pending={pendingFor(shown.editing.code)}
          nextVersion={nextVersion}
          findOwner={findOwner}
          onSave={(aliases) => onSave(shown.editing!.code, aliases)}
          onClose={onClose}
        />
      )}
    </SidePanel>
  )
}
