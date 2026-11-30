import { Skeleton } from '@/common/components'

/** 줄마다 [이름, 원천 표기, 보낸 메모] 막대 너비. 조금씩 달라야 실제 표처럼 보임 */
const ROW_WIDTHS = [
  ['w-14', 'w-32', 'w-2/5'],
  ['w-11', 'w-40', 'w-1/3'],
  ['w-13', 'w-28', 'w-1/2'],
  ['w-12', 'w-36', 'w-2/5'],
  ['w-14', 'w-30', 'w-1/3'],
  ['w-10', 'w-40', 'w-1/2'],
] as const

/** ChangeRequestRow와 같은 칸 · 높이의 회색 막대 줄 (검토 대기 불러오는 중과 같은 방식) */
export default function ChangeRequestSkeletonRows() {
  return ROW_WIDTHS.map(([name, source, note]) => (
    <li
      key={`${name} ${source} ${note}`}
      aria-hidden
      className="flex items-center gap-3.5 border-b border-subtle px-3.5 py-2.75"
    >
      <span className="flex w-37.5 shrink-0 items-center gap-2.5">
        {/* 줄 높이는 Avatar(34px)가 정해서 실제 행과 같음 */}
        <Skeleton className="size-8.5 rounded-full" />
        <span className="flex flex-col gap-1.5">
          <Skeleton className={`h-3 ${name}`} />
          <Skeleton className="h-2.5 w-16" />
        </span>
      </span>
      <span className="flex max-w-55 min-w-0 flex-1 flex-col gap-1.5">
        <Skeleton className={`h-3 ${source}`} />
        <Skeleton className="h-2.5 w-24" />
      </span>
      <span className="min-w-0 flex-1">
        <Skeleton className={`h-3 ${note}`} />
      </span>
      <span className="w-23 shrink-0">
        <Skeleton className="h-3 w-12" />
      </span>
    </li>
  ))
}
