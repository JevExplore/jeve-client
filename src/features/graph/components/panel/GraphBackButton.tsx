import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'

interface GraphBackButtonProps {
  /** 되돌릴 단계(펼치기 · 질의)나 이전 질문이 있을 때만 켬 */
  canGoBack: boolean
  /** 누르면 이전 질문 결과로 가는지 (펼치기를 다 되돌린 뒤) */
  toPreviousTurn?: boolean
  onBack: () => void
  className?: string
}

/** 뒤로 — 처음으로 왼쪽. 직전 펼치기 · 후속 질문 전으로 한 단계 되돌리고, 다 되돌렸으면 이전 질문 결과로 감 (처음으로 버튼과 같은 모양) */
export default function GraphBackButton({
  canGoBack,
  toPreviousTurn = false,
  onBack,
  className,
}: GraphBackButtonProps) {
  const label = toPreviousTurn ? '뒤로 (이전 질문 결과로)' : '뒤로'
  return (
    <button
      type="button"
      onClick={onBack}
      disabled={!canGoBack}
      aria-label={label}
      title={label}
      className={cn(
        'flex h-9 shrink-0 items-center gap-1 rounded-full border border-subtle bg-surface pr-3 pl-2 text-small-medium whitespace-nowrap text-primary shadow-floating transition-colors focus-visible:outline-2 focus-visible:outline-focus enabled:hover:bg-surface-hover disabled:text-disabled @max-lg:w-9 @max-lg:justify-center @max-lg:p-0',
        className,
      )}
    >
      <Icon name="chevron-left" size={14} />
      <span className="@max-lg:sr-only">뒤로</span>
    </button>
  )
}
