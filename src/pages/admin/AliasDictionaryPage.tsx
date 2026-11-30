import { cn } from '@/common/utils/cn'
import {
  DictionaryHeader,
  DictionarySidePanel,
  DictionaryTable,
  useAliasDictionary,
} from '@/features/alias-dictionary'
import { MOCK_DICTIONARY, MOCK_DICTIONARY_VERSION } from '@/mocks/dictionary'
import { MOCK_PENDING_ALIASES } from '@/mocks/dictionary-pending'

/** 0.3.0 → 0.3.1 (별칭을 고치면 패치 버전이 올라감) */
const bumpPatch = (version: string) =>
  version.replace(/(\d+)$/, (patch) => String(Number(patch) + 1))

/** Figma User2 / 별칭 사전 (116:1616) */
export default function AliasDictionaryPage() {
  const dictionary = useAliasDictionary(MOCK_DICTIONARY, MOCK_PENDING_ALIASES)
  const { panel } = dictionary

  return (
    // 오른쪽 패널(360px)이 열리면 그만큼 비워 둠 (패널과 같은 속도로)
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-3 px-7 pt-7 pb-6 transition-[padding] duration-300 ease-out motion-reduce:transition-none',
        panel && 'pr-97',
      )}
    >
      <DictionaryHeader
        version={MOCK_DICTIONARY_VERSION}
        query={dictionary.query}
        onQueryChange={dictionary.setQuery}
        onAdd={dictionary.openAdd}
      />

      <DictionaryTable
        tab={dictionary.tab}
        onTabChange={dictionary.setTab}
        counts={dictionary.counts}
        entries={dictionary.entries}
        selectedCode={panel?.mode === 'edit' ? panel.code : null}
        pendingFor={dictionary.pendingFor}
        onEdit={dictionary.openEdit}
      />

      <DictionarySidePanel
        panel={panel}
        tab={dictionary.tab}
        editing={dictionary.editing}
        tabEntries={dictionary.tabEntries}
        nextVersion={bumpPatch(MOCK_DICTIONARY_VERSION)}
        pendingFor={dictionary.pendingFor}
        findOwner={dictionary.findOwner}
        onPick={dictionary.openEdit}
        onSave={dictionary.saveAliases}
        onClose={dictionary.closePanel}
      />
    </div>
  )
}
