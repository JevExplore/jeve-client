import { Skeleton } from '@/common/components'

/** 줄마다 [이름, 원천 표기, Jev 후보] 막대 너비. 조금씩 달라야 실제 표처럼 보임 (첫 페이지 기본 9줄, Figma 시안도 9줄) */
const ROW_WIDTHS = [
  ['w-14', 'w-1/2', 'w-28'],
  ['w-11', 'w-3/5', 'w-36'],
  ['w-13', 'w-2/5', 'w-24'],
  ['w-12', 'w-1/2', 'w-34'],
  ['w-14', 'w-2/5', 'w-26'],
  ['w-10', 'w-3/5', 'w-34'],
  ['w-14', 'w-2/5', 'w-28'],
  ['w-12', 'w-1/2', 'w-24'],
  ['w-12', 'w-2/5', 'w-30'],
] as const

/** Figma User2 / 검토 대기 – 불러오는 중 · A 뼈대 (480:7279) — ReviewRow와 같은 칸 · 높이의 회색 막대 줄 */
export default function ReviewSkeletonRows() {
  return ROW_WIDTHS.map(([name, source, candidate]) => (
    <li
      // 줄마다 너비 조합이 달라서 키로 씀
      key={`${name} ${source} ${candidate}`}
      aria-hidden
      className="flex items-center gap-3.5 border-b border-subtle px-3.5 py-2.75"
    >
      {/* 선택 표시 */}
      <Skeleton className="size-4.5" />

      <span className="flex w-37.5 shrink-0 items-center gap-2.5">
        {/* 줄 높이는 Avatar(34px)가 정해서 실제 행과 같음 */}
        <Skeleton className="size-8.5 rounded-full" />
        <span className="flex flex-col gap-1.5">
          <Skeleton className={`h-3 ${name}`} />
          <Skeleton className="h-2.5 w-16" />
        </span>
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Skeleton className={`h-3 ${source}`} />
        <Skeleton className="h-2.5 w-24" />
      </span>

      <span className="flex w-50 shrink-0 flex-col gap-1.5">
        <Skeleton className="h-2.5 w-14" />
        <Skeleton className={`h-3 ${candidate}`} />
      </span>

      <span className="w-23 shrink-0">
        <Skeleton className="h-3 w-14" />
      </span>
    </li>
  ))
}
