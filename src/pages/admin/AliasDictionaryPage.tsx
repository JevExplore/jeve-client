import { Button, ReloadFailedAlert } from '@/common/components'
import { cn } from '@/common/utils/cn'
import {
  DictionaryHeader,
  DictionarySidePanel,
  DictionaryTable,
  useDictionaryData,
} from '@/features/alias-dictionary'

/** Figma User2 / 별칭 사전 (116:1616) — GET /admin/dictionary + POST/PATCH /admin/dictionary/aliases */
export default function AliasDictionaryPage() {
  const dictionary = useDictionaryData()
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
        version={dictionary.version ?? '-'}
        query={dictionary.query}
        onQueryChange={dictionary.setQuery}
        onAdd={dictionary.openAdd}
      />

      <DictionaryTable
        tab={dictionary.tab}
        onTabChange={dictionary.setTab}
        counts={dictionary.counts}
        entries={dictionary.entries}
        selectedCode={panel?.mode === 'edit' ? panel.entry.code : null}
        pendingFor={dictionary.pendingFor}
        onEdit={dictionary.openEdit}
        total={dictionary.total}
        pageStart={dictionary.pageStart}
        page={dictionary.page}
        totalPages={dictionary.totalPages}
        onPageChange={dictionary.setPage}
        loading={dictionary.isPending}
        stale={dictionary.isFetching}
        failure={
          dictionary.isDenied ? (
            '별칭 사전을 볼 권한이 없어요.'
          ) : dictionary.isError && dictionary.entries.length === 0 ? (
            <>
              별칭 사전을 불러오지 못했어요.
              <Button
                variant="secondary"
                disabled={dictionary.isRetrying}
                onClick={dictionary.retry}
              >
                다시 불러오기
              </Button>
            </>
          ) : undefined
        }
        notice={
          dictionary.isError &&
          !dictionary.isDenied &&
          dictionary.entries.length > 0 && (
            <ReloadFailedAlert
              listName="별칭 사전"
              reloading={dictionary.isRetrying}
              onReload={dictionary.retry}
            />
          )
        }
      />

      <DictionarySidePanel
        panel={panel}
        tab={dictionary.tab}
        editing={dictionary.editing}
        pendingFor={dictionary.pendingFor}
        findOwner={dictionary.findOwner}
        pickingCode={dictionary.pickingCode}
        pickError={dictionary.pickError}
        saving={dictionary.saving}
        saveError={dictionary.saveError}
        onPick={(candidate) => void dictionary.pickMasterForEdit(candidate)}
        onSave={(entry, aliases) => void dictionary.saveAliases(entry, aliases)}
        onClose={dictionary.closePanel}
      />
    </div>
  )
}
