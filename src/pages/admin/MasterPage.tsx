import { SidePanel } from '@/common/components'
import { cn } from '@/common/utils/cn'
import {
  HAS_ALIASES,
  MasterAddPanel,
  MasterHeader,
  MasterTable,
  nextCode,
  useMasterData,
} from '@/features/master'
import { MOCK_MASTER } from '@/mocks/master'

/** Figma User2 / Master (116:2151) — 추가만 가능 */
export default function MasterPage() {
  const master = useMasterData(MOCK_MASTER)
  const { adding, tab } = master

  return (
    // 오른쪽 패널(360px)이 열리면 그만큼 비워 둠 (패널과 같은 속도로)
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-3 px-7 pb-6 transition-[padding] duration-300 ease-out motion-reduce:transition-none',
        adding && 'pr-97',
      )}
    >
      <MasterHeader query={master.query} onQueryChange={master.setQuery} onAdd={master.openAdd} />

      <MasterTable
        tab={tab}
        onTabChange={master.setTab}
        counts={master.counts}
        entries={master.entries}
        addedCode={master.addedCode}
      />

      <SidePanel open={adding} aria-label="새 항목 추가">
        <MasterAddPanel
          // 열 때마다 · 종류가 바뀔 때마다 빈 칸으로 시작
          key={`${tab}-${adding}`}
          type={tab}
          code={nextCode(master.tab, master.tabEntries)}
          count={master.counts[tab]}
          categories={master.categories}
          withAlias={HAS_ALIASES.includes(tab)}
          findSameName={master.findSameName}
          onAdd={master.add}
          onClose={master.closeAdd}
        />
      </SidePanel>
    </div>
  )
}
