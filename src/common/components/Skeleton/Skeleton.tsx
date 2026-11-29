import { cn } from '@/common/utils/cn'

interface SkeletonProps {
  /** 크기 · 모양 클래스 (예: h-3.5 w-24). 기본은 글자 한 줄 높이 */
  className?: string
}

/**
 * 불러오는 동안 글자 · 칸 자리에 깔아 두는 회색 막대 (Figma에 시안이 없어 bg-subtle로 맞춤)
 * 화면 읽기 도구에는 안 읽힘. "불러오는 중" 안내는 쓰는 쪽에서 따로 둠
 * 움직임 줄이기 설정이면 깜빡이지 않음
 */
export default function Skeleton({ className }: SkeletonProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'block h-3.5 animate-pulse rounded-xs bg-subtle motion-reduce:animate-none',
        className,
      )}
    />
  )
}
