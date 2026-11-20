import { cn } from '@/common/utils/cn'

interface AvatarProps {
  /** 이름 첫 글자를 보여줌 */
  name: string
  className?: string
}

/** Figma Avatar (266:54) — 34px 원형, 이름 첫 글자 */
export default function Avatar({ name, className }: AvatarProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex size-8.5 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-label-strong text-brand',
        className,
      )}
    >
      {name.trim().charAt(0)}
    </span>
  )
}
