import { useState } from 'react'

import { CREATABLE_MASTER_TYPES, type CreatableMasterType } from '@/api/masters'
import { SidePanel } from '@/common/components'
import { cn } from '@/common/utils/cn'
import { objectParticle } from '@/common/utils/korean'
import {
  MasterAddPanel,
  MasterHeader,
  MasterTable,
  useCreatingMaster,
  useMasterData,
} from '@/features/master'
import type { MasterType } from '@/features/master'

const isCreatable = (type: MasterType): type is CreatableMasterType =>
  (CREATABLE_MASTER_TYPES as readonly MasterType[]).includes(type)

/** Figma User2 / Master (116:2151) — 서버 마스터 목록 · 추가만 가능 (역할 · 도메인은 조회만 가능) */
export default function MasterPage() {
  const master = useMasterData()
  const { tab } = master
  const [adding, setAdding] = useState(false)
  /** 방금 추가한 결과 안내 (첫 별칭을 못 넣었으면 그 안내) */
  const [notice, setNotice] = useState<string | null>(null)
  const open = adding && isCreatable(tab)
  // 저장하는 동안은 탭을 바꾸지 않음 (추가 칸이 사라지면 만든 결과 안내를 놓침)
  const saving = useCreatingMaster()

  return (
    // 오른쪽 패널(360px)이 열리면 그만큼 비워 둠 (패널과 같은 속도로)
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-3 px-7 pt-7 pb-6 transition-[padding] duration-300 ease-out motion-reduce:transition-none',
        open && 'pr-97',
      )}
    >
      <MasterHeader
        query={master.query}
        onQueryChange={master.setQuery}
        onAdd={
          isCreatable(tab) && !master.isDenied
            ? () => {
                setNotice(null)
                setAdding(true)
              }
            : undefined
        }
      />

      {notice && (
        <p
          role="status"
          className="rounded-control bg-page px-4 py-2.5 text-body-medium text-secondary"
        >
          {notice}
        </p>
      )}

      <MasterTable
        tab={tab}
        onTabChange={(next) => {
          if (saving) return
          setAdding(false)
          master.setTab(next)
        }}
        counts={master.counts}
        entries={master.entries}
        query={master.query}
        total={master.total}
        pageStart={master.pageStart}
        page={master.page}
        totalPages={master.totalPages}
        onPageChange={master.setPage}
        loading={master.isPending}
        failed={master.isError}
        denied={master.isDenied}
        onRetry={master.retry}
        retrying={master.isRetrying}
        stale={master.isFetching}
      />

      <SidePanel open={open} aria-label="새 항목 추가">
        {isCreatable(tab) && (
          <MasterAddPanel
            // 열 때마다 · 종류가 바뀔 때마다 빈 칸으로 시작
            key={`${tab}-${adding}`}
            type={tab}
            active={open}
            onCreated={({ created, aliasError }) => {
              setAdding(false)
              // 새 항목이 바로 보이게 코드로 검색
              master.setQuery(created.code)
              setNotice(
                aliasError ??
                  `${created.code} ${created.name}${objectParticle(created.name)} 추가했어요.`,
              )
            }}
            onClose={() => setAdding(false)}
          />
        )}
      </SidePanel>
    </div>
  )
}
