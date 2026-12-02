import skLogo from '@/assets/logos/sk-logo.svg'
import skalaLogo from '@/assets/logos/skala-logo.svg'
import { cn } from '@/common/utils/cn'

/**
 * Figma Footer Mark / SK · SKALA (57:292) — 파트너 로고를 나란히 놓는 방식으로
 * SK 로고(30px)에서 'SK' 글자는 아래쪽 y 17~30이라, SKALA는 그 글자 높이 · 밑선에 맞추고
 * 구분선은 'SK' 글자 가운데(y 24)를 기준으로 위아래로 늘림
 */
export default function FooterMark({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-start', className)}>
      <img src={skLogo} alt="SK" className="h-7.5" />
      <span aria-hidden className="mt-3 ml-2.5 h-6 border-l border-default" />
      <img src={skalaLogo} alt="SKALA" className="mt-4.5 ml-3.5 h-3" />
    </div>
  )
}
