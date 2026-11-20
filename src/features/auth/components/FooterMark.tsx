import skLogo from '@/assets/logos/sk-logo.svg'
import { cn } from '@/common/utils/cn'

/** Figma Footer Mark / SK · SKALA (57:292) */
export default function FooterMark({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-3.5 text-secondary', className)}>
      <img src={skLogo} alt="SK" />
      <span aria-hidden className="h-3.5 w-px bg-current" />
      <span className="text-label-strong tracking-widest">SKALA</span>
    </div>
  )
}
