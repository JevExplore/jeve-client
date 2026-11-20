import Avatar from '@/common/components/Avatar/Avatar'
import { cn } from '@/common/utils/cn'

interface ProfileProps {
  name: string
  role: string
  className?: string
}

/** Figma Profile (266:56) — 사이드바 아래 로그인한 사람. 이름 · 역할은 한 줄에서 … 처리 */
export default function Profile({ name, role, className }: ProfileProps) {
  return (
    <div className={cn('flex items-center gap-2.5 px-3 py-2.5', className)}>
      <Avatar name={name} />
      <div className="flex min-w-0 flex-1 flex-col gap-px">
        <p className="truncate text-label-nav text-primary">{name}</p>
        <p className="truncate text-small text-secondary">{role}</p>
      </div>
    </div>
  )
}
